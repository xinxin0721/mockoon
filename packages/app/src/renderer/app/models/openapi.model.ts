import { OpenApiReimportDiff } from '@mockoon/commons';

export type OpenApiReimportPlan = OpenApiReimportDiff & {
  environmentName: string;
};

export type OpenApiReimportPreviewState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; plan: OpenApiReimportPlan }
  | { status: 'error'; error: string };
