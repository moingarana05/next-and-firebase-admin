import { NextResponse } from 'next/server';
import { db } from "@/utils/firebase";
import { collection, getDocs } from "firebase/firestore";

// Helper to sanitize Firestore data (Handles Timestamps and MongoDB $numberLong objects)
const sanitizeData = (data: any): any => {
    if (data === null || data === undefined) return data;

    // Handle plain timestamp objects from migrated data {_seconds, _nanoseconds}
    if (typeof data === 'object' && data.seconds !== undefined && data.nanoseconds !== undefined) {
        const milliseconds = data.seconds * 1000 + data.nanoseconds / 1000000;
        return new Date(milliseconds).toISOString();
    }

    // Handle MongoDB $numberLong objects
    if (typeof data === 'object' && data['$numberLong'] !== undefined) {
        return Number(data['$numberLong']);
    }

    if (Array.isArray(data)) {
        return data.map(sanitizeData);
    }

    if (typeof data === 'object') {
        // Special case for Firestore document data which might have toDate method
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

export async function GET() {
    try {
        const catSnap = await getDocs(collection(db, "serviceCategories"));

        const categories = catSnap.docs.map(doc => {
            const catData = sanitizeData(doc.data());
            return {
                id: doc.id,
                ...catData
            };
        });

        return NextResponse.json({ success: true, data: categories });
    } catch (error: any) {
        console.error("Error in getCategories:", error);
        return NextResponse.json(
            { success: false, error: error.message || "Failed to fetch categories" },
            { status: 500 }
        );
    }
}
