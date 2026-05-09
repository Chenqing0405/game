import { Navigate, Route, Routes } from "react-router-dom";
import { TeamSessionProvider } from "./context/TeamSession";
import Home from "./pages/Home";
import TeamRoom from "./pages/TeamRoom";
import Rank from "./pages/Rank";

export default function App() {
  return (
    <TeamSessionProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/team" element={<TeamRoom />} />
        <Route path="/rank" element={<Rank />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </TeamSessionProvider>
  );
}
