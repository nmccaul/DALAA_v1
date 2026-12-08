import { describe, expect, it } from "vitest";
import { feedbackArea, isTab, placeLabel, sectionsOf, TABS } from "./area";

const site = "https://dalaa-v1.vercel.app";
const course = `${site}/courses/0e0735e5-ad33-470d-8713-bb0464c9ed00`;
const activity = "dfd635b1-fa80-4cd3-bf3d-d29a6ffd0c75";
const at = (url: string) => {
  const p = feedbackArea(url);
  return `${p.tab}/${p.section}`;
};

describe("feedbackArea", () => {
  it("files Activities pages, the new-activity steps and the student page under Activities", () => {
    expect(at(course)).toBe("activities/list");
    expect(at(`${course}/`)).toBe("activities/list");
    expect(at(`${course}/activities/${activity}`)).toBe("activities/list");
    expect(at(`${course}/activities/${activity}/assign`)).toBe("activities/list");
    expect(at(`${course}/activities/new/study-chat?step=goal`)).toBe("activities/create");
    expect(at(`${course}/activities/${activity}/setup/grading`)).toBe("activities/create");
    expect(at(`${site}/activities/${activity}`)).toBe("activities/student");
    expect(at(`${site}/`)).toBe("activities/student");
  });

  it("files Materials, Results, Setup and Help pages under their tab", () => {
    expect(at(`${course}/materials?source=paste`)).toBe("materials/list");
    expect(at(`${course}/materials/new?kind=web`)).toBe("materials/add");
    expect(at(`${course}/materials/case-writer`)).toBe("materials/add");
    expect(at(`${course}/grading?view=grades`)).toBe("results/grades");
    expect(at(`${course}/grading/attempts/250f3a2e-2a5a-4015-aa81-86658b5c70d3`)).toBe("results/chat");
    expect(at(`${course}/grading?view=insights`)).toBe("results/insights");
    expect(at(`${course}/grading/insights/928ed615-4e6a-48a0-99dd-913076e0789b`)).toBe("results/insights");
    expect(at(`${course}/dalaa`)).toBe("setup/setup");
    // The same tabs under their names since 2026-11-30.
    expect(at(`${course}/results?view=insights`)).toBe("results/insights");
    expect(at(`${course}/results/insights/928ed615-4e6a-48a0-99dd-913076e0789b`)).toBe("results/insights");
    expect(at(`${course}/results/attempts/x`)).toBe("results/chat");
    expect(at(`${course}/results`)).toBe("results/grades");
    expect(at(`${course}/setup`)).toBe("setup/setup");
    expect(at(`${course}/students`)).toBe("setup/students");
    expect(at(`${course}/setup/class-list`)).toBe("setup/students");
    expect(at(`${course}/setup/preferences`)).toBe("setup/setup");
    expect(at(`${course}/setup/ai`)).toBe("setup/setup");
    expect(at(`${course}/add-to-canvas`)).toBe("setup/canvas");
    expect(at(`${course}/help`)).toBe("help/help");
  });

  it("puts everything else under Other", () => {
    expect(at(`${site}/courses`)).toBe("other/courses");
    expect(at(`${site}/settings/feedback`)).toBe("other/settings");
    expect(at(`${site}/sign-in`)).toBe("other/sign-in");
    expect(at("not a url")).toBe("other/other");
  });

  it("files the admin and superuser portals under their own place", () => {
    expect(at(`${site}/admin`)).toBe("other/admin");
    expect(at(`${site}/admin/all`)).toBe("other/admin");
    expect(at(`${site}/admin/d/${activity}/budget`)).toBe("other/admin");
    expect(at(`${site}/superuser`)).toBe("other/superuser");
    expect(at(`${site}/superuser/logs?level=error`)).toBe("other/superuser");
    expect(at(`${site}/superuser/feedback/${activity}`)).toBe("other/superuser");
    // Only the portals themselves, not a page that merely starts with the word.
    expect(at(`${site}/administration`)).toBe("other/other");
  });

  it("names a place in words for the inbox", () => {
    expect(placeLabel(feedbackArea(`${site}/admin/d/${activity}/budget`))).toBe("Admin portal");
    expect(placeLabel(feedbackArea(`${site}/superuser/logs`))).toBe("Superuser portal");
    expect(placeLabel(feedbackArea(`${course}/grading?view=grades`))).toBe("Results · Grades");
    expect(placeLabel(feedbackArea(`${course}/help`))).toBe("Help");
    expect(placeLabel(feedbackArea(`${course}/dalaa`))).toBe("Setup");
    expect(placeLabel(feedbackArea("not a url"))).toBe("Anything else");
  });

  it("only ever names a section its tab lists", () => {
    const urls = [course, `${course}/materials/new`, `${course}/grading/attempts/x`, `${course}/students`, `${site}/settings`, `${site}/x`, `${site}/admin/all`, `${site}/superuser/people`, `${site}/sign-in`];
    for (const url of urls) {
      const p = feedbackArea(url);
      expect(sectionsOf(p.tab).map((s) => s.key)).toContain(p.section);
    }
  });

  it("checks a tab from the address bar", () => {
    expect(TABS.map((t) => t.label)).toEqual(["Activities", "Materials", "Results", "Setup", "Help", "Other"]);
    expect(isTab("results")).toBe(true);
    expect(isTab("insights")).toBe(false);
  });
});
