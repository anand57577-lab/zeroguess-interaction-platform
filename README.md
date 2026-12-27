# ZEROGUESS

### AI-Powered Project Requirement Analysis & Brief Management

<p align="center">
  <strong>Less Guesswork. Clearer Requirements. Better Projects.</strong>
</p>

<p align="center">
  <a href="https://zeroguess-interaction-platform.vercel.app/">Live Demo</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/anand57577-lab/zeroguess-interaction-platform.git">GitHub Repository</a>
</p>

## About the Project

**ZEROGUESS** is an AI-powered platform that transforms vague client project requests into clear, structured and actionable project briefs.

Clients often submit incomplete requirements, leading to misunderstandings, scope confusion and unnecessary development rework.

ZEROGUESS uses Large Language Models (LLMs) to analyze project requests, identify missing information, detect ambiguities and generate clarification questions. It provides a collaborative workspace where employees can review requirements, communicate directly with clients and approve finalized project briefs.

## Key Features

- **AI Requirement Analysis:** Converts natural-language project requests into structured requirements.
- **Requirement Classification:** Separates information into Confirmed, Unclear and Missing categories.
- **Source Verification:** Connects extracted requirements with the original client request and supporting text.
- **Smart Clarification:** Generates relevant questions to resolve ambiguities and missing information.
- **Client–Employee Real-Time Chat:** Provides project-specific messaging for direct communication between clients and employees.
- **Persistent Chat History:** Stores conversations so both parties can access previous messages and maintain communication context.
- **Project Activity Tracking:** Helps clients follow important project updates, review progress and understand pending actions.
- **AI Re-Analysis:** Updates requirement analysis using additional client information.
- **Structured Project Brief:** Organizes project objectives, features, deliverables, constraints and acceptance criteria.
- **Version Management:** Maintains project brief versions and tracks changes.
- **Risk Analysis:** Identifies scope conflicts, dependencies, timeline concerns, budget concerns and ambiguity risks.
- **Approval Workflow:** Allows employees to validate and approve the final project brief.
- **Role-Based Access:** Provides separate client and employee dashboards.
- **Demo Environment:** Supports restricted demo accounts and isolated demo data.

## How It Works

```text
Client Submits Project Request
             |
             v
      AI Requirement Analysis
             |
             v
   Confirmed | Unclear | Missing
             |
             v
    Employee Reviews Analysis
             |
             v
     Clarification Questions
             |
             v
  Client–Employee Communication
       (Project-Based Chat)
             |
             v
       Client Responds
             |
             v
       AI Re-Analysis
             |
             v
    Structured Project Brief
             |
             v
      Employee Approval
             |
             v
       Final Project Brief
```

## Technology Stack

| Category            | Technologies                    |
| ------------------- | ------------------------------- |
| Frontend            | React 19, Vite                  |
| Styling             | Tailwind CSS                    |
| Routing             | React Router                    |
| Backend             | Node.js, Express.js, TypeScript |
| Database            | PostgreSQL                      |
| ORM                 | Prisma                          |
| Authentication      | JWT, bcrypt                     |
| AI Integration      | Google Gemini                   |
| Validation          | Zod                             |
| Frontend Deployment | Vercel                          |
| Backend Deployment  | Render                          |

## Project Architecture

```text
       React + Vite Frontend
                |
                v
          Express REST API
                |
     +----------+-----------+
     |          |           |
     v          v           v
   Auth       AI Service   Chat Service
                |           |
                v           v
             Gemini     Message Storage
                            |
                            v
                       PostgreSQL
                            ^
                            |
                       Prisma ORM
```

## Quick Start

### Prerequisites

- Node.js 20+
- npm
- PostgreSQL
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/anand57577-lab/zeroguess-interaction-platform.git

cd zeroguess-interaction-platform
```

### 2. Install Dependencies

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

### 3. Configure Environment Variables

Create `backend/.env`:

```env
DATABASE_URL="your_postgresql_connection_url"
JWT_SECRET="your_secure_jwt_secret"
GEMINI_API_KEY="your_gemini_api_key"
LLM_PROVIDER="gemini"
```

### 4. Initialize Database

```bash
npm run prisma:migrate
npm run prisma:seed
```

### 5. Start the Application

```bash
npm run dev
```

Open the application:

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:4000/api](http://localhost:4000/api)

## Project Structure

```text
ZEROGUESS/
├── frontend/       # React application
├── backend/        # Express API and business logic
│   ├── src/
│   └── prisma/     # Database schema and migrations
├── package.json
└── README.md
```

## Security & Reliability

- JWT-based authentication and role-based authorization.
- bcrypt password hashing.
- Zod-based input and AI output validation.
- API rate limiting and security headers.
- Prompt-injection safeguards.
- Source-grounded requirement verification.
- Secure, role-based client–employee communication.
- Persistent project-specific message history.
- Client data isolation and restricted demo access.
- Backend-only storage of private API credentials.

## Deployment

| Component  | Platform      |
| ---------- | ------------- |
| Frontend   | Vercel        |
| Backend    | Render        |
| Database   | PostgreSQL    |
| AI Service | Google Gemini |

Configure production environment variables securely on the respective hosting platforms.

## Project Information

| Detail       | Information                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| Project      | ZEROGUESS                                                                                                |
| Team         | The Code Crackers                                                                                        |
| Category     | AI-Powered Full Stack Application                                                                        |
| Live Website | [https://zeroguess-interaction-platform.vercel.app/](https://zeroguess-interaction-platform.vercel.app/)                                             |
| Repository   | [https://github.com/anand57577-lab/zeroguess-interaction-platform.git](https://github.com/anand57577-lab/zeroguess-interaction-platform.git) |

## Author & Team

**Team Leader — ANAND S**

- Full Stack & AI Development
- Email: [anand.57577@gmail.com](mailto\:anand.57577@gmail.com)

**Team Member — PUJA LOKKU**

- Full Stack Development
- Email: [pujalokku49@gmail.com](mailto\:pujalokku49@gmail.com)

## Conclusion

ZEROGUESS bridges the communication gap between clients and development teams by combining AI-powered requirement analysis with direct client–employee communication, collaborative review and structured project brief management.

By bringing requirement clarification, persistent communication and human approval into one platform, ZEROGUESS helps reduce assumptions, improve transparency and establish a reliable foundation for successful project development.

---

\<p align="center">
&#x20; \<strong>ZEROGUESS — Less Guesswork. Better Projects.\</strong>
\</p>
