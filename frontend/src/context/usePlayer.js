import { useContext } from "react";
import { PlayerContext } from "./PlayerContextValue";

export function usePlayer() {
  const context = useContext(PlayerContext);

  if (!context) {
    throw new Error("usePlayer phải được sử dụng bên trong PlayerProvider");
  }

  return context;
}
