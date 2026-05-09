"use client"

import { SessionProvider } from "next-auth/react"
import { FirebaseAuthProvider } from "@/hooks/useFirebaseAuth"

// THIS WILL WORK

export default function Providers({ children }: { children: React.ReactNode }) {
    return (
        <SessionProvider>
            <FirebaseAuthProvider>
                {children}
            </FirebaseAuthProvider>
        </SessionProvider>
    )
}