import { GITHUB_URL } from "./shared";

// Independent from both installer channels. Pin the source behind every preview claim.
export const preview = {
  version: "1.5.0a1",
  commit: "9d10f85976af55eb8172bf86f55f1b6ea28bf446",
} as const;

export const previewDoc = (path: string) => `${GITHUB_URL}/blob/${preview.commit}/${path}`;
export const previewPath = (zh: boolean) => zh ? "/zh/flywheel" : "/flywheel";
