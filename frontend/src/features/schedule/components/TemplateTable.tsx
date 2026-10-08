import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";

import type { ScheduleTemplate } from "../types";
import { groupLabel } from "../utils";

interface TemplateTableProps {
  templates: ScheduleTemplate[];
  /** Builds the edit link for a template. */
  getEditHref: (templateId: string) => string;
}

export function TemplateTable({ templates, getEditHref }: TemplateTableProps) {
  return (
    <SectionCard title="Schedule templates">
      <div className="-mx-5 overflow-x-auto sm:-mx-6">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <caption className="sr-only">
            Standard schedule templates for the current term
          </caption>
          <thead>
            <tr className="border-y border-border bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <th scope="col" className="px-5 py-3 sm:px-6">
                Group schedule
              </th>
              <th scope="col" className="px-4 py-3">
                Template
              </th>
              <th scope="col" className="px-4 py-3">
                Courses
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {templates.map((template) => (
              <tr
                key={template._id}
                className="border-b border-border last:border-b-0"
              >
                <th scope="row" className="px-5 py-4 font-medium sm:px-6">
                  {template.group ? groupLabel(template.group) : "Unknown"}
                </th>
                <td className="px-4 py-4">{template.templateIdentifier}</td>
                <td className="px-4 py-4">{template.entries.length}</td>
                <td className="px-4 py-4">
                  <span className="inline-flex rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground">
                    {template.publicationStatus === "PUBLISHED"
                      ? "Published"
                      : "Unpublished"}
                  </span>
                </td>
                <td className="px-4 py-4 text-right">
                  <Link
                    to={getEditHref(template._id)}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Edit
                    <span className="sr-only">
                      {" "}
                      template {template.templateIdentifier}
                    </span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}
