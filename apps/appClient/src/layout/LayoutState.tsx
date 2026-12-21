import type { ReactNode } from "react";
import PauseMenu from "../components/PauseMenu";

type typeLayoutState = {
  children: ReactNode;
};

const LayoutState = ({ children }: typeLayoutState) => {
  return (
    <div className="w-full h-screen flex flex-col">
      <div className="flex flex-1 overflow-hidden">
        <PauseMenu />
        <main className="flex-1 relative w-full h-full">
          {children}
        </main>
      </div>
    </div>
  );
};
export default LayoutState;
