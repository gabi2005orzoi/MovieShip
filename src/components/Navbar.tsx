import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface NavbarProps {
  rightSlot?: ReactNode;
}

export function Navbar({ rightSlot }: NavbarProps) {
  return (
    <header className="border-b border-neutral-900 bg-black">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-white hover:opacity-90 focus:outline-none"
        >
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            className="h-12 w-12q shrink-0 object-contain"
          />
          <span>
            Movie<span className="text-yellow-400">Ship</span>
          </span>
        </Link>

        {rightSlot}
      </div>
    </header>
  );
}
