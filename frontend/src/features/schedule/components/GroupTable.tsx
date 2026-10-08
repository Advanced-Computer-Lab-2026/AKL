import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";

import type { GroupSchedule } from "../types";
import { groupLabel } from "../utils";

interface GroupTableProps {
  groups: GroupSchedule[];
  /** Builds the edit link for a group schedule. */
  getEditHref: (groupId: string) => string;
}

export function GroupTable({ groups, getEditHref }: GroupTableProps) {
  return (
    <SectionCard title="Group schedules">
      <div className="-mx-5 overflow-x-auto sm:-mx-6">
        <table className="w-full min-w-[420px] border-collapse text-left text-sm">
          <caption className="sr-only">
            Group schedules (shared lectures) for the current term
          </caption>
          <thead>
            <tr className="border-y border-border bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <th scope="col" className="px-5 py-3 sm:px-6">
                Group
              </th>
              <th scope="col" className="px-4 py-3">
                Courses
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr
                key={group._id}
                className="border-b border-border last:border-b-0"
              >
                <th scope="row" className="px-5 py-4 font-medium sm:px-6">
                  {groupLabel(group)}
                </th>
                <td className="px-4 py-4">{group.entries.length}</td>
                <td className="px-4 py-4 text-right">
                  <Link
                    to={getEditHref(group._id)}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Edit
                    <span className="sr-only"> {groupLabel(group)}</span>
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
