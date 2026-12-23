"use client";

import { useAuth } from "@/app/context/AuthContext";
import Hub from "./Hub";

export default function ConnectedHub() {
  const { session } = useAuth();
  return <Hub key={session?.user.id ?? "guest"} session={session} />;
}
