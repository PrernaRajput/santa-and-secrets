# Secret Santa

A mobile-first Secret Santa participant experience built with React, TypeScript, Vite, and Framer Motion.

## Run locally

```sh
npm install
npm run dev
```

The current experience is a front-end prototype. The participant sequence is Start → join question → avatar → details → confirmation. It includes the three-theme semicircle, screen-design carousel, address copy/paste guidance, hobby validation (1–5), and 20 gender-filterable avatar choices. Participant progress and the demo event schedule are saved in the current browser using localStorage.

The confirmation screen moves through a giftee reveal, gift-sending deadline, and Secret Santa reveal based on the editable demo dates. Scratch/tap reveals are interactive; the final reveal also listens for device motion and plays a synthesized “faaaah” sound after a user gesture. The “Event admin” control is only a local preview setting, not an authenticated admin feature.

## Production integrations still required

The repository started without an application or backend. Invitation validation, secure HttpOnly sessions, Firestore persistence/rules, scheduled matching, admin tools, and protected reveal APIs are not implemented. The sample countdown and reveal data are presentation fixtures; they must not be used to run a real gift exchange. Configure Firebase Admin credentials and Vercel Functions, define event dates/timezone and admin authentication, then replace local prototype state with authenticated API calls before collecting real addresses or assignments.

Provider buttons explain the manual address copy/paste flow; the site does not claim to import accounts from Blinkit, Amazon, Zomato, or Flipkart.
