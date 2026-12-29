import { cn } from "@/lib/utils";

export interface FilterChipProps {
  active: boolean;
  label: string;
  onClick(): void;
}

// 壁纸库与图片源共用的筛选标签芯片按钮
export function FilterChip({ active, label, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-2.5 py-1 text-2xs font-medium transition duration-200 ease-gallery focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
        active
          ? "border-primary/70 bg-primary/12 text-primary shadow-glow-sm"
          : "border-border/60 bg-secondary/30 text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}
