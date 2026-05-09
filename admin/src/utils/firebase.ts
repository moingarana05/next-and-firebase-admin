import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// Firebase configuration for mybarberkioskapp project
const firebaseConfig = {
  apiKey: "AIzaSyAw5_BfPPiuzcxzSPQRAi2VQKzERf8L_vA",
  authDomain: "mybarberkioskapp.firebaseapp.com",
  projectId: "mybarberkioskapp",
  storageBucket: "mybarberkioskapp.firebasestorage.app",
  messagingSenderId: "833951657954",
  appId: "1:833951657954:web:9bc77c8ffbe9e0ad6f93bb"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

export default app;
