import { NextResponse } from 'next/server';
import { db } from "@/utils/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";

// Helper to sanitize Firestore data
const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return data;

    if (typeof data === 'object' && data.seconds !== undefined && data.nanoseconds !== undefined) {
        const milliseconds = data.seconds * 1000 + data.nanoseconds / 1000000;
        return new Date(milliseconds).toISOString();
    }

    if (typeof data === 'object' && data['$numberLong'] !== undefined) {
        return Number(data['$numberLong']);
    }

    if (Array.isArray(data)) {
        return data.map(sanitizeData);
    }

    if (typeof data === 'object') {
        if (typeof data.toDate === 'function') {
            return data.toDate().toISOString();
        }

        const sanitized: any = {};
        for (const key in data) {
            sanitized[key] = sanitizeData(data[key]);
        }
        return sanitized;
    }

    return data;
};

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { categoryId } = body;

        if (!categoryId) {
            return NextResponse.json(
                { success: false, error: "Missing categoryId" },
                { status: 400 }
            );
        }

        const q = query(collection(db, "services"), where("categoryId", "==", categoryId));
        const querySnapshot = await getDocs(q);

        const data = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...sanitizeData(doc.data())
        }));

        return NextResponse.json({ success: true, data: data });
    } catch (error: any) {
        console.error("Error in getServicesByCategory:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Failed to fetch services" },
            { status: 500 }
        );
    }
}
