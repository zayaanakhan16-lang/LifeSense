interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[108px] z-[60] flex justify-center px-3">
      <div className="max-w-[90vw] rounded-full border border-hairline bg-navy px-4 py-2 text-center text-[11px] font-semibold text-white shadow-float ls-fade-in">
        {message}
      </div>
    </div>
  );
}
