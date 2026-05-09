import React, { createContext, useContext, useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import { auth, db } from "../utils/firebase";
import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    sendPasswordResetEmail
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

interface UserData {
    id: string;
    email: string;
    username: string;
    role: string;
    phoneNumber?: string;
    dob?: string;
    gender?: string;
    designation?: string;
    profilePicture?: string;
    lastLoginAt?: string;
    createdAt?: string;
    updatedAt?: string;
}

interface AuthState {
    user: UserData | null;
    firebaseUser: FirebaseUser | null;
    loading: boolean;
    remember?: boolean;
}

interface LoginResponse {
    success: boolean;
    message?: string;
    details?: any;
}

export interface FirebaseAuthContextProps {
    currentAuth?: AuthState;
    loginUser: (credentials: {
        email: string;
        password: string;
        remember?: boolean;
    }) => Promise<LoginResponse>;
    logoutUser: () => Promise<void>;
    loading: boolean;
    resetPassword: (email: string) => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextProps | undefined>(undefined);

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [currentAuth, setCurrentAuth] = useState<AuthState>({
        user: null,
        firebaseUser: null,
        loading: true,
        remember: false
    });

    // Fetch user data from Firestore
    const fetchUserData = async (firebaseUser: FirebaseUser): Promise<UserData | null> => {
        try {
            const userDocRef = doc(db, "users", firebaseUser.uid);
            const userDoc = await getDoc(userDocRef);

            if (userDoc.exists()) {
                const data = userDoc.data();
                return {
                    id: firebaseUser.uid,
                    email: firebaseUser.email || "",
                    username: data.username || "",
                    role: data.role || "DEFAULT",
                    phoneNumber: data.phoneNumber || "",
                    dob: data.dob || "",
                    gender: data.gender || "",
                    designation: data.designation || "",
                    lastLoginAt: data.lastLoginAt || "",
                    createdAt: data.createdAt?.toDate?.()?.toISOString() || "",
                    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || "",
                };
            }
            return null;
        } catch (error) {
            console.error("Error fetching user data:", error);
            return null;
        }
    };

    // Listen to Firebase auth state changes
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                const userData = await fetchUserData(firebaseUser);
                setCurrentAuth({
                    user: userData,
                    firebaseUser,
                    loading: false,
                    remember: currentAuth.remember
                });
            } else {
                setCurrentAuth({
                    user: null,
                    firebaseUser: null,
                    loading: false,
                    remember: false
                });
            }
        });

        return () => unsubscribe();
    }, []);

    const loginUser = async (credentials: {
        email: string;
        password: string;
        remember?: boolean;
    }): Promise<LoginResponse> => {
        try {
            const userCredential = await signInWithEmailAndPassword(
                auth,
                credentials.email,
                credentials.password
            );

            const userData = await fetchUserData(userCredential.user);

            setCurrentAuth({
                user: userData,
                firebaseUser: userCredential.user,
                loading: false,
                remember: credentials.remember
            });

            // Store remember preference
            if (credentials.remember) {
                localStorage.setItem("rememberMe", "true");
            } else {
                sessionStorage.setItem("sessionActive", "true");
            }

            return {
                success: true,
                details: userData,
            };
        } catch (error: any) {
            console.error("Login error:", error);
            return {
                success: false,
                message: error.message || "Login failed",
            };
        }
    };

    const logoutUser = async () => {
        try {
            await signOut(auth);
            localStorage.removeItem("rememberMe");
            sessionStorage.removeItem("sessionActive");
            setCurrentAuth({
                user: null,
                firebaseUser: null,
                loading: false,
                remember: false
            });
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    const resetPassword = async (email: string) => {
        try {
            await sendPasswordResetEmail(auth, email);
        } catch (error) {
            console.error("Password reset error:", error);
            throw error;
        }
    };

    return (
        <FirebaseAuthContext.Provider
            value={{
                currentAuth: currentAuth.user ? currentAuth : undefined,
                loginUser,
                logoutUser,
                loading: currentAuth.loading,
                resetPassword,
            }}
        >
            {children}
        </FirebaseAuthContext.Provider>
    );
};

export const useFirebaseAuth = (): FirebaseAuthContextProps => {
    const context = useContext(FirebaseAuthContext);
    if (!context) {
        throw new Error("useFirebaseAuth must be used within a FirebaseAuthProvider");
    }
    return context;
};
