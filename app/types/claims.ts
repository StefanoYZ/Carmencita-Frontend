export interface ClaimSummary {caseCode:string;createdAt:string;publicStatus:string}
export interface PublicClaimCreated extends ClaimSummary {uploadToken:string;uploadTokenExpiresAt:string}
export interface ClaimAttachment {attachmentId:number;resolutionId:number|null;attachmentPurpose:string;fileName:string;contentType:string;fileSizeBytes:number}
export interface ClaimResolution {resolutionId:number;resolutionType:string;description:string;amount:string|null;verificationStatus:string;recordedByUserId:number;verifiedByUserId:number|null}
export interface ClaimCase {
  claimId:number;caseCode:string;shipmentId:number;handlingAgencyId:number;claimantRole:string;source:string;categoryCode:string;
  description:string;requestedSolution:string|null;status:string;responseDueAt:string;firstAttendedAt:string|null;overdue:boolean;
  resolutions:ClaimResolution[];attachments:ClaimAttachment[];
  events:{claimEventId:number;eventType:string;internalNote:string|null;occurredAt:string}[];
}
