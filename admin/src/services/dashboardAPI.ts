import { db } from "../utils/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";

export const getDashboardAPI = async () => {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const servicesSnapshot = await getDocs(collection(db, "services"));

    // For completed jobs, filter by status
    // For completed jobs, filter by status (using queue for individual jobs)
    const completedQuery = query(collection(db, "queue"), where("status", "==", "COMPLETED"));
    const completedSnapshot = await getDocs(completedQuery);

    // For active queue, filter by status PENDING or IN_PROGRESS (using queue)
    const activeQuery = query(collection(db, "queue"), where("status", "in", ["PENDING", "IN_PROGRESS"]));
    const activeSnapshot = await getDocs(activeQuery);

    return {
      data: {
        success: 1,
        data: {
          totalCustomers: usersSnapshot.size,
          totalServices: servicesSnapshot.size,
          totalCompletedJobs: completedSnapshot.size,
          activeQueueCount: activeSnapshot.size
        }
      }
    };
  } catch (error: any) {
    console.error("Dashboard API Error:", error);
    return {
      data: {
        success: 0,
        message: error.message
      }
    };
  }
};
