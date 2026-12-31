// The MonthlyClose Workflow: a thin adapter from Cloudflare's `step` to runMonthlyClose
// (close-process.ts), which holds the logic and is tested in Node. Instance ID:
// `company_<companyId>_close_<yyyy-mm>` (workflowInstanceId); the shop comes from the ID the
// starter created, and the params must agree with it.
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { workerSecrets } from "../worker/secrets.ts";
import { closeId, EventTimeout, parseWorkflowInstanceId, runMonthlyClose, type CloseOutcome, type CloseParams, type StepApi } from "./close-process.ts";
import { closeDeps, processRuntime } from "./runtime.ts";

export class MonthlyClose extends WorkflowEntrypoint<Env, CloseParams> {
	override async run(event: Readonly<WorkflowEvent<CloseParams>>, step: WorkflowStep): Promise<CloseOutcome> {
		const fromId = parseWorkflowInstanceId(event.instanceId);
		const { companyId, month, ownerUserId } = event.payload;
		// Tenant check on the process ID: the params must name the shop and month the ID names.
		if (!fromId || fromId.companyId !== companyId || fromId.month !== month || !ownerUserId) return { state: "wrong_company" };
		const rt = await processRuntime(this.env);
		try {
			const api: StepApi = {
				// Each step opens its own connection and releases it, so none is held across a wait (and a
				// retry after a broken connection gets a fresh one).
				do: <T>(name: string, fn: () => Promise<T>) =>
					step.do(name, async () => {
						try {
							return JSON.parse(JSON.stringify(await fn())) as never;
						} finally {
							await rt.close();
						}
					}) as Promise<T>,
				waitForEvent: async <T>(name: string, o: { type: string; timeout: string }) => {
					try {
						const e = await step.waitForEvent<Rpc.Serializable<T>>(name, { type: o.type, timeout: o.timeout as never });
						return { payload: e.payload as T };
					} catch {
						// A wait ends with an error only when its timeout passes.
						throw new EventTimeout(o.type);
					}
				},
				sleep: (name, duration) => step.sleep(name, duration as never),
			};
			return await runMonthlyClose(api, { companyId, month, instanceId: closeId(companyId, month) }, closeDeps(rt, workerSecrets(this.env).link, ownerUserId));
		} finally {
			await rt.close();
		}
	}
}
