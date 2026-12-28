import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { AlertTriangle, RotateCcw } from "lucide-react";

const RouteErrorPage = () => {
  const error = useRouteError();

  let title = "Something Went Wrong";
  let detail = "An unexpected error occurred while rendering this page.";

  if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText || "Error"}`;
    detail =
      typeof error.data === "string"
        ? error.data
        : "The requested view could not be loaded.";
  } else if (error instanceof Error) {
    detail = error.message;
  }

  return (
    <div className="min-h-screen bg-marathon-bg text-white font-mono flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-black/70 border-4 border-red-500/60 p-8 flex flex-col gap-5 shadow-2xl">
        <div className="flex items-center gap-3 text-red-400">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-widest">
            {title}
          </h1>
        </div>

        <p className="text-xs text-gray-300 leading-relaxed border-l-2 border-white/20 pl-3 wrap-break-word">
          {detail}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-black hover:bg-gray-200 font-black uppercase tracking-widest text-xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reload
          </button>
          <Link
            to="/"
            className="px-5 py-2.5 border-2 border-white/20 text-gray-200 hover:border-white hover:bg-white/10 font-black uppercase tracking-widest text-xs transition-colors"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RouteErrorPage;
