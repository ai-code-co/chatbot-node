# 🚀 AI Receptionist Chatbot – Full-Stack Project  

This project implements an **AI-powered receptionist system** capable of:

- Handling natural-language appointment booking  
- Collecting user details (name, phone, email, purpose, date/time)  
- Validating business hours (9 AM – 6 PM)  
- Ensuring 1-hour appointment slots  
- Checking availability via **Google Calendar API (OAuth2)**  
- Creating events on the admin Google Calendar  
- Sending confirmation emails to users using **Gmail API (OAuth2)**  
- Reading/summarizing uploaded documents  
- Searching, reading, drafting, and sending emails using Gmail integrations  

---

# 📦 Tech Stack

### **Backend**
- Node.js  
- Express  
- LangChain  
- Google Calendar API (OAuth2)  
- Gmail API (OAuth2)  
- Firestore  
- Multer  

### **Frontend**
- React + Vite  
- Axios  

---

# 🔧 Backend Setup

## 1. Install dependencies  
```
cd backend
npm install
```

## 2. Create `.env`  
```
PORT=3000
OPENAI_API_KEY=your_openai_key
GOOGLE_CALENDAR_ID=your_calendar_id
ADMIN_EMAIL=your_admin_email@gmail.com
```

## 3. Google OAuth Setup  

### Gmail Token  
```
node src/google/getToken.js
```

### Calendar Token  
```
node src/google/getCalendarToken.js
```

## 4. Start backend  
```
npm run dev
```

---

# 💻 Frontend Setup

## Install & run  
```
cd frontend
npm install
npm run dev
```

---

# 🤖 Appointment Booking Flow

User starts with:  
```
I want to book an appointment
```

The assistant asks:  
1. Full name  
2. Phone  
3. Email  
4. Purpose  
5. Date & time  

Backend performs:  
- Date/time normalization  
- Missing-year auto-detection  
- Business hour validation  
- 1-hour duration enforcement  
- Slot availability check  
- Calendar event creation  
- Confirmation email sending  

If successful:  
```
Your appointment is booked successfully for DD/MM/YYYY HH:MM AM/PM.
A confirmation email has been sent.
```

If unavailable:  
```
Sorry, that time slot is not available. Please choose another time.
```

---

# 📂 Features Summary

- Appointment booking with natural language  
- Google Calendar event creation  
- Gmail-based appointment confirmation  
- Document reading & summarization  
- Gmail search, read, draft, send  
- Firestore-backed chat history  
- File uploads (PDF, DOCX, PPTX, CSV, JSON, TXT)  

---

# 🛠 Development Commands

### Backend
```
npm install
npm run dev
```

### Frontend
```
npm install
npm run dev
```

---

# 🎉 Project Ready

Your AI receptionist system is fully functional and integrated end‑to‑end.
