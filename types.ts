export enum SampleType {
  Primary = 'Primary',
  Duplicate = 'Duplicate',
  Standard = 'Standard',
  Blank = 'Blank',
  NotSampled = 'Not Sampled',
  Sampled = 'Sampled',
}

export interface Sample {
  id: string;
  from: number;
  to: number;
  type: SampleType;
  uuid: string;
  materialName?: string; // To store specific standard/blank names
  materialUuid?: string;
  sampleType?: string;
  sampleMethod?: string;
  pSampleId?: string;
  assayType?: string;
  comment?: string;
}

export interface Standard {
  uuid: string;
  name: string;
}

export interface Blank {
  uuid: string;
  name: string;
}

export interface Project {
  uuid: string;
  code: string;
  description: string;
}

export interface Sampler {
  uuid: string;
  name: string;
}

export interface DrillHole {
  uuid: string;
  holeId: string;
  startDepth?: number;
  holeDepth?: number;
  firstSampleId: string;
  samples: Sample[];
  projectUuid?: string;
  samplerUuid?: string;
  sampledDate: string;
}

export const NOT_SAMPLED_REASONS = ["Not Sampled", "Sample not recovered", "Void/Stope"];