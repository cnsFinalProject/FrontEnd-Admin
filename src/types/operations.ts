// 운영 화면(운영 현황, 이상 건, 서비스 상태) 타입 · 주인: 진성민
// API 명세 초안 v0.6.67 「공통 데이터 정의」 Issue, ServiceStatus, API-ADM-02, API-ADM-08 을 따른다.

export type IssueType = 'TRANSFER' | 'REPAYMENT' | 'DOCUMENT';

/** 30분 넘게 확인 중, 반환 보류, 은행 점검 대기, 문서 PDF 생성 실패 */
export type IssueKind = 'DELAYED' | 'RETURN_HELD' | 'BANK_MAINTENANCE_WAIT' | 'DOCUMENT_FAILED';

/** 확인 필요 건. requestNo 는 송금, docNo 와 contractId 는 문서일 때만 있다 */
export type Issue = {
  issueId: number | string;
  type: IssueType;
  issueKind: IssueKind;
  /** 송금이면 transferId, 문서면 documentId */
  targetId: number;
  requestNo: string | null;
  docNo: string | null;
  contractId: number | null;
  status: string;
  reason: string;
  /** 멈추기 시작한 시각(ISO-8601 UTC). 못 받았으면 null */
  since: string | null;
  /** since 부터 지난 시간. 못 받았으면 null */
  elapsedSeconds: number | null;
};

/** 진행 중 계약으로 세는 다섯 상태(확정 62, 64) */
export type ActiveContractStatus = 'NEGOTIATING' | 'SIGNING' | 'CONCLUDED' | 'DISBURSING' | 'REPAYING';

export type StatusCount = { status: ActiveContractStatus; count: number };

/** API-ADM-02 응답. 답하지 않은 서비스의 값은 null 이고 그 이름이 unavailable 에 있다 */
export type AdminDashboardResponse = {
  members: number | null;
  activeContracts: number | null;
  concludedThisMonth: number | null;
  issueSummary: { failed: number | null; delayed: number | null } | null;
  statusDistribution: StatusCount[] | null;
  issues: Issue[] | null;
  issueTotalCount: number | null;
  unavailable: string[];
  asOf: string;
};

/** API-ADM-06 응답 */
export type AdminIssueListResponse = {
  items: Issue[];
  totalCount: number;
  unavailable: string[];
  asOf: string;
};

/** API-ADM-13 응답(202). 받아들였다는 뜻이고 돈이 돌아갔다는 뜻이 아니다 */
export type ReturnRetryResponse = { status: 'ACCEPTED' };

export type ServiceStatus = 'UP' | 'SLOW' | 'DOWN' | 'UNKNOWN';

/** API-ADM-08 services[]. 답이 없으면 responseMs 는 null */
export type ServiceHealth = {
  name: string;
  status: ServiceStatus;
  responseMs: number | null;
  checkedAt: string | null;
  since: string | null;
};

export type AdminServicesHealthResponse = {
  services: ServiceHealth[];
  asOf: string;
  /** Grafana 가 답하지 않으면 embedUrl 과 expiresAt 이 null, 설정이 없으면 grafana 가 null */
  grafana: { embedUrl: string | null; expiresAt: string | null; linkUrl: string } | null;
};
