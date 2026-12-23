import type { Metadata } from "next";
import Hub from "./ConnectedHub";
import "./hub.css";

export const metadata: Metadata = {
  title: "파티 찾기 | Guildeline",
  description:
    "게임과 시간, 취향이 맞는 팀원을 만나 함께 플레이할 게임을 골라보세요.",
  alternates: { canonical: "/hub" },
  openGraph: {
    title: "Guildeline 멀티플레이 허브",
    url: "/hub",
    images: ["/hub-art/camp.png"],
  },
};
export default function HubPage() {
  return <Hub />;
}
