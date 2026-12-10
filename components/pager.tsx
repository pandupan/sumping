"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationEllipsis,
} from "./ui/pagination";
import { Button } from "./ui/button";

export function Pager({
  page,
  pages,
  go,
}: {
  page: number;
  pages: number;
  go: (n: number) => void;
}) {
  const values = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((x) => x >= 1 && x <= pages)
    .sort((a, b) => a - b);
  return (
    <Pagination aria-label="Navigasi halaman" className="data-pager">
      <span>
        Halaman {page} dari {pages}
      </span>
      <PaginationContent>
        <PaginationItem>
          <Button
            size="icon"
            variant="outline"
            type="button"
            disabled={page <= 1}
            aria-label="Halaman sebelumnya"
            onClick={() => go(page - 1)}
          >
            <ChevronLeft size={15} />
          </Button>
        </PaginationItem>
        {values.map((n, i) => (
          <PaginationItem key={n}>
            {i > 0 && n > values[i - 1] + 1 && <PaginationEllipsis />}
            <Button
              size="icon"
              type="button"
              variant={n === page ? "default" : "ghost"}
              aria-current={n === page ? "page" : undefined}
              aria-label={"Halaman " + n}
              onClick={() => go(n)}
            >
              {n}
            </Button>
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button
            size="icon"
            variant="outline"
            type="button"
            disabled={page >= pages}
            aria-label="Halaman berikutnya"
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={15} />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
