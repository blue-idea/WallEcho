import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n/runtime";
import { buildPageNumbers } from "../config/gallery";
import { Button } from "./ui/button";

export interface PaginationBarProps {
  page: number;
  totalPages: number;
  hasNext?: boolean;
  disabled?: boolean;
  onPageChange(page: number): void;
  className?: string;
}

// 统一使用 button 而非 a 标签，避免在 HashRouter 下触发路由跳变
export function PaginationBar({
  page,
  totalPages,
  hasNext,
  disabled = false,
  onPageChange,
  className,
}: PaginationBarProps) {
  const { t } = useI18n();
  const knownTotal = totalPages > 0;
  const canGoPrev = page > 1;
  const canGoNext = hasNext ?? (knownTotal && page < totalPages);

  // 仅有单页且无下一页时不渲染导航容器，避免干扰页面 landmark 语义
  if ((!knownTotal || totalPages <= 1) && !canGoPrev && !canGoNext) {
    return null;
  }

  const pageNumbers = knownTotal ? buildPageNumbers(page, totalPages) : [];

  return (
    <nav
      role="navigation"
      aria-label={t("pagination.aria")}
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-4",
        className,
      )}
    >
      <span className="font-mono-nums text-xs text-muted-foreground">
        {knownTotal
          ? t("pagination.summary", { page, total: totalPages })
          : t("pagination.current", { page })}
      </span>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !canGoPrev}
          aria-label={t("pagination.previous")}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("pagination.previous")}</span>
        </Button>

        {pageNumbers.map((item, index) =>
          item === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center text-muted-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </span>
          ) : (
            <Button
              key={item}
              type="button"
              variant={item === page ? "default" : "ghost"}
              size="sm"
              disabled={disabled}
              aria-label={t("pagination.page", { page: item })}
              aria-current={item === page ? "page" : undefined}
              onClick={() => {
                if (item !== page) onPageChange(item);
              }}
              className="h-8 min-w-8 px-2 font-mono-nums"
            >
              {item}
            </Button>
          ),
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !canGoNext}
          aria-label={t("pagination.next")}
          onClick={() => onPageChange(page + 1)}
        >
          <span>{t("pagination.next")}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
