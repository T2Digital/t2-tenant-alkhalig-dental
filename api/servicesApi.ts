import { db } from "../firebase";
import {
  getDocs,
  updateDoc,
  setDoc,
  deleteDoc,
  writeBatch
} from "firebase/firestore";
import { Service } from "../types";
import { appData } from "../constants";
import { tenantCollection as collection, tenantDoc as doc } from "../tenantBootstrap";

const COLLECTION_NAME = "services";

export const getServices = async (): Promise<Service[]> => {
  try {
    const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
    const services: Service[] = [];
    querySnapshot.forEach((docSnap) => {
      services.push(docSnap.data() as Service);
    });
    return services;
  } catch (e: any) {
    if (e?.code !== "permission-denied" && !String(e?.message || "").includes("Missing or insufficient permissions")) {
      console.warn("Services read fallback:", e?.message || e);
    }
    return appData.services;
  }
};

export const createService = async (newService: Service): Promise<void> => {
  try {
    const clean = JSON.parse(JSON.stringify(newService));
    const serviceRef = doc(db, COLLECTION_NAME, clean.id);
    await setDoc(serviceRef, clean);
  } catch (e) {
    console.error("Error creating service: ", e);
    throw new Error("Could not create service");
  }
};

export const updateService = async (serviceId: string, updates: Partial<Service>): Promise<void> => {
  try {
    const cleanUpdates = JSON.parse(JSON.stringify(updates));
    const serviceRef = doc(db, COLLECTION_NAME, serviceId);
    await updateDoc(serviceRef, cleanUpdates);
  } catch (e) {
    console.error("Error updating service: ", e);
    throw new Error("Could not update service");
  }
};

export const deleteService = async (serviceId: string): Promise<void> => {
  try {
    const serviceRef = doc(db, COLLECTION_NAME, serviceId);
    await deleteDoc(serviceRef);
  } catch (e) {
    console.error("Error deleting service: ", e);
    throw new Error("Could not delete service");
  }
};

export const seedServicesIfEmpty = async (): Promise<Service[]> => {
  try {
    const services = await getServices();
    if (services.length > 0) {
      return services;
    }

    console.log("Seeding services to Firestore...");
    const batch = writeBatch(db);

    appData.services.forEach((service) => {
      const docRef = doc(db, COLLECTION_NAME, service.id);
      batch.set(docRef, service);
    });

    await batch.commit();
    return appData.services;
  } catch (e: any) {
    if (e?.code !== "permission-denied" && !String(e?.message || "").includes("Missing or insufficient permissions")) {
      console.warn("Services seed fallback:", e?.message || e);
    }
    return appData.services;
  }
};
