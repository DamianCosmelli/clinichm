interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

const ErrorState = ({
  message = 'No se pudieron cargar los datos.',
  onRetry,
  retryLabel = 'Reintentar',
}: ErrorStateProps) => (
  <div
    role="alert"
    className="w-full p-8 rounded-lg border border-[#B42318] bg-[var(--Neutral-FBFBFB,#FBFBFB)] flex flex-col items-center justify-center gap-4 text-center"
  >
    <p className="text-[#B42318] text-xl font-medium font-['Poppins']">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md bg-[#D69E41] px-4 py-2 text-white font-['Poppins'] hover:bg-opacity-90"
      >
        {retryLabel}
      </button>
    )}
  </div>
);

export default ErrorState;
