import { AuthOptions, getServerSession } from "next-auth"
import Credentials from 'next-auth/providers/credentials';
import { z } from 'zod';
import { Role } from '@/@core/enums';
import { auth, db } from "./src/utils/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

const authOptions: AuthOptions = {
  pages: {
    signIn: '/login',
    signOut: '/login',
  },
  providers: [
    Credentials({
      name: 'Credentials',
      credentials: {
        email: { label: "Email", type: "email", placeholder: "jsmith" },
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
        remember: { label: "Remember Me", type: "checkbox" },
        role: { label: "Role", type: "text" }
      },
      async authorize(credentials) {
        console.log('credentials', credentials);
        const parsedCredentials = z
          .object({
            email: z.string().email().optional(),
            username: z.string().min(3).optional(),
            password: z.string().min(6),
            role: z.nativeEnum(Role),
            remember: z.boolean().optional(),
          })
          .refine((data) => data.email || data.username, {
            message: "Either email or username is required",
          })
          .safeParse(credentials);

        if (!parsedCredentials.success) {
          console.log('Invalid credentials', parsedCredentials.error.format());
          return null;
        }

        const { email, username, password } = parsedCredentials.data;

        try {
          let targetEmail = email;

          // 1. If username is provided instead of email, find the user in Firestore to get their email
          if (!targetEmail && username) {
            const { collection, query, where, getDocs } = await import("firebase/firestore");
            const q = query(collection(db, "users"), where("username", "==", username));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
              targetEmail = querySnapshot.docs[0].data().email;
            } else {
              console.error('User not found in Firestore for username:', username);
              return null;
            }
          }

          if (!targetEmail) {
            console.error('No email found for login attempt');
            return null;
          }

          // 2. Sign in with Firebase Auth (using the email we found)
          const userCredential = await signInWithEmailAndPassword(auth, targetEmail, password);
          const firebaseUser = userCredential.user;

          // 3. Fetch user data from Firestore by email (since UIDs might not match MongoDB IDs)
          const { collection, query, where, getDocs } = await import("firebase/firestore");
          const qProfile = query(collection(db, "users"), where("email", "==", targetEmail));
          const profileSnapshot = await getDocs(qProfile);

          if (profileSnapshot.empty) {
            console.error('User profile not found in Firestore for email:', targetEmail);
            return null;
          }

          const userDoc = profileSnapshot.docs[0];
          const userData = userDoc.data();
          const idToken = await firebaseUser.getIdToken();

          // 4. Map to NextAuth user structure
          const nextAuthUser = {
            id: userDoc.id, // Use the Firestore document ID (original MongoDB ID)
            _id: userDoc.id,
            email: userData.email,
            username: userData.username || '',
            firstName: userData.firstName || '',
            middleName: userData.middleName || '',
            lastName: userData.lastName || '',
            phoneNumber: userData.phoneNumber || '',
            dob: userData.dob || '',
            gender: userData.gender || 'NOT_SPECIFY',
            role: userData.role === 'ADMIN' ? Role.ADMIN : Role.USER,
            sessionToken: idToken,
            refreshToken: firebaseUser.refreshToken,
          };

          console.log('Login successful:', nextAuthUser);
          return nextAuthUser as any;

        } catch (error: any) {
          console.error('Login error:', error.code, error.message);
          return null;
        }
      },
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.firstName = user.firstName;
        token.lastName = user.lastName;
        token.gender = user.gender;
        token.phoneNumber = user.phoneNumber;
        token.dob = user.dob;
        token.refreshToken = user.refreshToken;
        token.sessionToken = user.sessionToken;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.refreshToken = token.refreshToken as string;
        session.user.sessionToken = token.sessionToken as string;
        session.user.firstName = token.firstName as string;
        session.user.lastName = token.lastName as string;
        session.user.phoneNumber = token.phoneNumber as string;
        session.user.dob = token.dob as string;
        session.user.gender = token.gender as string;
      }
      return session;
    },
  }
};

declare module "next-auth" {
  interface User {
    _id: string;
    id: string;
    role: Role;
    firstName: string;
    lastName: string;
    gender: string;
    profilePicture: string;
    phoneNumber: string;
    dob: string;
    sessionToken: string | null;
    refreshToken: string | null;
  }
  interface Session {
    user: User;
  }
}

const getSession = () => getServerSession(authOptions)

export { authOptions, getSession }