# Secret Santa

A mobile-first Secret Santa participant experience built with React, TypeScript, Vite, and Framer Motion.

## Run locally

```sh
npm install
npm run dev
```

The current experience is a front-end prototype. It demonstrates the participant screens, theme switcher, address copy/paste workflow, hobby validation (1–5), avatar selection, participation consent, and scratch reveal interaction. Participant progress is saved in the current browser using localStorage.

## Production integrations still required

The repository started without an application or backend. Invitation validation, secure HttpOnly sessions, Firestore persistence/rules, scheduled matching, admin tools, and protected reveal APIs are not implemented. The sample countdown and reveal data are presentation fixtures; they must not be used to run a real gift exchange. Configure Firebase Admin credentials and Vercel Functions, define event dates/timezone and admin authentication, then replace local prototype state with authenticated API calls before collecting real addresses or assignments.

Provider buttons explain the manual address copy/paste flow; the site does not claim to import accounts from Blinkit, Amazon, Zomato, or Flipkart.
