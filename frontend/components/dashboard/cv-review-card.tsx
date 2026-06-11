import Link from "next/link";
import { FileSearch, ArrowRight, ListChecks } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
export function CvReviewCard() {
  return (
    <Link href="/reports/global" className="block group">
      {" "}
      <Card className=" border-primary/20 hover:border-primary/40 transition-all">
        {" "}
        <CardContent className="pt-5 flex items-center gap-4">
          {" "}
          <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors flex-shrink-0">
            {" "}
            <FileSearch className="h-6 w-6" />{" "}
          </div>{" "}
          <div className="flex-1 min-w-0">
            {" "}
            <div className="flex items-center gap-2">
              {" "}
              <h3 className="text-sm font-semibold text-foreground">
                {" "}
                View your CV Strength Report{" "}
              </h3>{" "}
              <ListChecks className="h-3.5 w-3.5 text-primary" />{" "}
            </div>{" "}
            <p className="text-xs text-muted-foreground mt-0.5">
              {" "}
              Your resume has been analysed. See how your CV scores and get your
              full career analysis.{" "}
            </p>{" "}
          </div>{" "}
          <ArrowRight className="h-4 w-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />{" "}
        </CardContent>{" "}
      </Card>{" "}
    </Link>
  );
}
