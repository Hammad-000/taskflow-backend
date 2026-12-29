# TaskFlow Backend

A RESTful backend API for **TaskFlow**, a Project Management SaaS application. Built with Node.js, Express.js, TypeScript, and MongoDB.

## 🚀 Features

- User authentication and authorization
- JWT-based authentication
- Password hashing with bcrypt
- User and admin role management
- Project management
- Task management
- Dashboard statistics
- Input validation using Zod
- MongoDB database integration
- Secure HTTP-only cookie support
- CORS configuration

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Backend:** Express.js
- **Language:** TypeScript
- **Database:** MongoDB Atlas
- **ODM:** Mongoose
- **Authentication:** JWT
- **Password Hashing:** bcryptjs
- **Validation:** Zod
- **Cookie Handling:** cookie-parser

## 📁 Project Structure

```text
taskflow-backend/
├── src/
│   ├── config/
│   │   └── db.ts
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── types/
│   ├── utils/
│   ├── validations/
│   ├── app.ts
│   └── server.ts
├── .env
├── .gitignore
├── package.json
├── package-lock.json
└── tsconfig.json
```

## ⚙️ Installation

**1. Clone the repository**

```bash
git clone https://github.com/Hammad-000/taskflow-backend.git
```

**2. Navigate to the project**

```bash
cd taskflow-backend
```

**3. Install dependencies**

```bash
npm install
```

**4. Configure environment variables**

Create a `.env` file in the root directory:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
FRONTEND_URL=http://localhost:3000
```

**5. Start development server**

```bash
npm run dev
```

**6. Build the project**

```bash
npm run build
```

## 🔗 API Routes

| Module | Base Route |
|---|---|
| Authentication | `/api/auth` |
| Tasks | `/api/tasks` |
| Projects | `/api/projects` |
| Dashboard | `/api/dashboard` |
| Admin | `/api/admin` |

## 🌐 Deployment

The backend is deployed on Vercel.

**Live API:** [Add your backend deployment URL here]

## 🔒 Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Server port |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret key for JWT authentication |
| `FRONTEND_URL` | Frontend URL for CORS |

## 👨‍💻 Author

**Hammad Ahmed**

- GitHub: [Hammad-000](https://github.com/Hammad-000)
- Portfolio: [Visit Portfolio](https://hammad-nine.vercel.app/)

---

⭐ If you find this project useful, consider giving it a star!