import { db } from "$lib/server/db";
import { specs, tasks, projectInfo } from "$lib/server/db/schema";
import { eq } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params }) => {
	const projectId = Number(params.id);

	const infoRows = db.select().from(projectInfo).where(eq(projectInfo.projectId, projectId)).all();
	const projectInfoData = infoRows.length > 0 ? {
		id: infoRows[0].id,
		vision: infoRows[0].vision || "",
		targetUsers: infoRows[0].targetUsers || "",
		problemStatement: infoRows[0].problemStatement || "",
		keyBenefits: infoRows[0].keyBenefits || "",
		techStack: infoRows[0].techStack || "",
		successMetrics: infoRows[0].successMetrics || "",
		competitors: infoRows[0].competitors || "",
		constraints: infoRows[0].constraints || "",
	} : null;

	const allSpecs = db
    .select()
    .from(specs)
    .where(eq(specs.projectId, projectId))
    .all();

  const allTasks = db
    .select()
    .from(tasks)
    .where(eq(tasks.projectId, projectId))
    .all();

  const prds = allSpecs.filter((s) => s.type === "prd");
  const features = allSpecs.filter((s) => s.type === "feature");

  const featureMap = new Map(features.map((f) => [f.id, f]));
  const tasksByFeatureId = new Map<number, typeof allTasks>();
  for (const t of allTasks) {
    if (t.featureId) {
      const list = tasksByFeatureId.get(t.featureId) || [];
      list.push(t);
      tasksByFeatureId.set(t.featureId, list);
    }
  }

  const featuresByParentId = new Map<number, typeof features>();
  for (const f of features) {
    const parentId = f.parentId ?? 0;
    const list = featuresByParentId.get(parentId) || [];
    list.push(f);
    featuresByParentId.set(parentId, list);
  }

  const orphanFeatures = features.filter((f) => {
    const parent = f.parentId ? allSpecs.find((s) => s.id === f.parentId) : null;
    return !parent || parent.type !== "prd";
  });

  const orphanTasks = allTasks.filter((t) => !t.featureId);

  const tree = prds.map((prd) => {
    const prdFeatures = featuresByParentId.get(prd.id) || [];
    return {
      id: prd.id,
      type: "prd",
      title: prd.title,
      description: prd.description,
      status: prd.status,
      children: prdFeatures.map((f) => ({
        id: f.id,
        type: "feature",
        title: f.title,
        description: f.description,
        status: f.status,
        children: (tasksByFeatureId.get(f.id) || []).map((t) => ({
          id: t.id,
          type: "task",
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          taskNumber: t.taskNumber,
          isBacklog: t.isBacklog,
        })),
      })),
    };
  });

  if (orphanFeatures.length > 0) {
    tree.push({
      id: 0,
      type: "prd",
      title: "Unlinked Features",
      description: "",
      status: "draft",
      children: orphanFeatures.map((f) => ({
        id: f.id,
        type: "feature",
        title: f.title,
        description: f.description,
        status: f.status,
        children: (tasksByFeatureId.get(f.id) || []).map((t) => ({
          id: t.id,
          type: "task",
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          taskNumber: t.taskNumber,
          isBacklog: t.isBacklog,
        })),
      })),
    });
  }

  if (orphanTasks.length > 0) {
    tree.push({
      id: -1,
      type: "prd",
      title: "Unlinked Tasks",
      description: "",
      status: "draft",
      children: [
        {
          id: 0,
          type: "feature",
          title: "No Feature",
          description: "",
          status: "draft",
          children: orphanTasks.map((t) => ({
            id: t.id,
            type: "task",
            title: t.title,
            description: t.description,
            status: t.status,
            priority: t.priority,
            taskNumber: t.taskNumber,
            isBacklog: t.isBacklog,
          })),
        },
      ],
    });
  }

  return json({ projectInfo: projectInfoData, tree });
};