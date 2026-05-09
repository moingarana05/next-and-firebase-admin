import { auth, db } from "../utils/firebase";
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    signOut
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

export const loginAPI = async (data: any) => {
    const userCredential = await signInWithEmailAndPassword(auth, data.email, data.password);
    return { data: { user: userCredential.user } };
};

export const userGeneralRegisterAPI = async (data: any) => {
    const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
    // Create user profile in Firestore
    await setDoc(doc(db, "users", userCredential.user.uid), {
        email: data.email,
        username: data.username,
        role: "DEFAULT",
        createdAt: new Date()
    });
    return { data: { id: userCredential.user.uid } };
};

export const forgotPasswordAPI = async (data: any) => {
    await sendPasswordResetEmail(auth, data.email);
    return { data: { success: true } };
};

export const logoutAPI = async () => {
    await signOut(auth);
    return { data: { success: true } };
};

// Placeholder for remaining APIs if needed for compatibility
export const sendVerifyEmailAPI = async (data: any) => { return { data: { success: true } }; };
export const verifyEmailAPI = async (data: any) => { return { data: { success: true } }; };
export const sendVerifyPhoneAPI = async (data: any) => { return { data: { success: true } }; };
export const verifyPhoneAPI = async (data: any) => { return { data: { success: true } }; };
export type sendVerifyEmailAPIPayload = any;
export type sendVerifyPhoneAPIPayload = any;
export type verifyAPIPayload = any;
