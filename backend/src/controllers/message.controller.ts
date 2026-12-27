import { Request, Response } from 'express';
import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

const uuidSchema = z.string().uuid('Invalid identifier format');

export const sendMessageSchema = z.object({
  content: z
    .string()
    .transform((val) =>
      val
        // Strip unsafe ASCII control characters except tab/newline
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
    )
    .pipe(
      z
        .string()
        .min(1, 'Message cannot be empty')
        .max(2000, 'Message must be under 2000 characters')
    ),
});

function buildAccessibleRequestWhere(
  user: { userId: string; role: Role },
  requestId?: string
): Prisma.ProjectRequestWhereInput {
  const base: Prisma.ProjectRequestWhereInput = {};
  if (requestId) {
    base.id = requestId;
  }

  if (user.role === Role.CLIENT) {
    base.clientId = user.userId;
  } else if (user.role === Role.DEMO_CLIENT) {
    base.clientId = user.userId;
    base.isDemo = true;
  } else if (user.role === Role.DEMO_EMPLOYEE) {
    base.isDemo = true;
  } else if (user.role !== Role.EMPLOYEE) {
    // Defensive fallback: deny unknown roles
    base.id = '__unauthorized__';
  }

  return base;
}

const SAFE_SENDER_SELECT = {
  id: true,
  name: true,
  role: true,
} as const;

export async function sendMessage(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.requestId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid project request ID' });
    return;
  }
  const requestId = parsedId.data;
  const { content } = req.body as z.infer<typeof sendMessageSchema>;

  const accessibleRequest = await prisma.projectRequest.findFirst({
    where: buildAccessibleRequestWhere(user, requestId),
    select: { id: true },
  });

  if (!accessibleRequest) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  const message = await prisma.message.create({
    data: {
      requestId: accessibleRequest.id,
      senderId: user.userId,
      content,
    },
    include: {
      sender: {
        select: SAFE_SENDER_SELECT,
      },
    },
  });

  res.status(201).json({ message });
}

export async function getConversation(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.requestId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid project request ID' });
    return;
  }
  const requestId = parsedId.data;

  const accessibleRequest = await prisma.projectRequest.findFirst({
    where: buildAccessibleRequestWhere(user, requestId),
    select: { id: true },
  });

  if (!accessibleRequest) {
    res.status(404).json({ error: 'Project request not found' });
    return;
  }

  const messages = await prisma.message.findMany({
    where: { requestId: accessibleRequest.id },
    orderBy: { createdAt: 'asc' },
    include: {
      sender: {
        select: SAFE_SENDER_SELECT,
      },
    },
  });

  const unreadCount = messages.filter(
    (m) => m.senderId !== user.userId && !m.isRead
  ).length;

  res.json({ messages, unreadCount });
}

export async function markMessageRead(req: Request, res: Response): Promise<void> {
  const user = req.user!;
  const parsedId = uuidSchema.safeParse(req.params.messageId);
  if (!parsedId.success) {
    res.status(400).json({ error: 'Invalid message ID' });
    return;
  }
  const messageId = parsedId.data;

  const existing = await prisma.message.findFirst({
    where: {
      id: messageId,
      request: buildAccessibleRequestWhere(user),
    },
    include: {
      sender: {
        select: SAFE_SENDER_SELECT,
      },
    },
  });

  if (!existing) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }

  if (existing.senderId === user.userId) {
    res.status(403).json({ error: 'Cannot mark your own sent message as read' });
    return;
  }

  if (existing.isRead) {
    res.json({ message: existing });
    return;
  }

  const updated = await prisma.message.update({
    where: { id: existing.id },
    data: {
      isRead: true,
      readAt: new Date(),
    },
    include: {
      sender: {
        select: SAFE_SENDER_SELECT,
      },
    },
  });

  res.json({ message: updated });
}

export async function getUnreadCount(req: Request, res: Response): Promise<void> {
  const user = req.user!;

  const unreadMessages = await prisma.message.findMany({
    where: {
      isRead: false,
      senderId: { not: user.userId },
      request: buildAccessibleRequestWhere(user),
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      requestId: true,
      content: true,
      createdAt: true,
      sender: {
        select: { id: true, name: true, role: true },
      },
      request: {
        select: { id: true, title: true },
      },
    },
  });

  const byRequest: Record<string, number> = {};
  const threadMap = new Map<
    string,
    {
      requestId: string;
      requestTitle: string;
      unreadCount: number;
      latestContent: string;
      senderName: string;
      createdAt: Date;
    }
  >();

  for (const msg of unreadMessages) {
    byRequest[msg.requestId] = (byRequest[msg.requestId] ?? 0) + 1;
    if (!threadMap.has(msg.requestId)) {
      threadMap.set(msg.requestId, {
        requestId: msg.requestId,
        requestTitle: msg.request.title,
        unreadCount: 1,
        latestContent: msg.content,
        senderName: msg.sender.name,
        createdAt: msg.createdAt,
      });
    } else {
      threadMap.get(msg.requestId)!.unreadCount += 1;
    }
  }

  res.json({
    unreadCount: unreadMessages.length,
    byRequest,
    threads: Array.from(threadMap.values()),
  });
}
