// 05b 계약 상세(상환 중), 05c 계약 상세(보내는 중) · 주인: 진성민
// 금액, 회차, 송금 상태는 보이고 이름은 서버가 가린 값만 보인다. 원문, 서명, PDF, 끝난 이유는 받지도 보이지도 않는다(F-ADM-04).
import type { ReactNode } from 'react';
import { contractStatus, contractSummary, disburseView, installmentStatus, methodText, noInstallments, openRequestText, splitText, versionText } from '../../domain/contract.ts';
import { formatDay, formatKstDay } from '../../lib/day.ts';
import { EMPTY, formatKst, orEmpty } from '../../lib/format.ts';
import { formatWon, wonParts } from '../../lib/money.ts';
import { isHeldEnter, isRepeatClick } from '../../lib/repeatPress.ts';
import type { AdminContractDetailResponse, AdminInstallment, ContractParty } from '../../types/lookups.ts';
import { Panel, Skeleton } from '../../ui/Panel.tsx';
import { StatusPill } from '../../ui/StatusPill.tsx';
import { Screen } from '../layout/Screen.tsx';

type Props = {
  /** 불러오는 중이면 undefined */
  data: AdminContractDetailResponse | undefined;
  onBack: () => void;
  /** 송금 서비스가 답하지 않았을 때 상세를 다시 부른다 */
  onRetry: () => void;
  /** 요청번호를 누르면 거래 조회로 간다 */
  onOpenTransfer: (requestNo: string) => void;
};

/** 답하지 않은 것은 「—」(없음)와 다르게 보인다 */
const NOT_LOADED = '못 불러옴';

export function ContractDetail({ data, onBack, onRetry, onOpenTransfer }: Props) {
  const status = data ? contractStatus(data.contract.status) : null;
  const summary = data ? contractSummary(data) : null;

  return (
    <Screen
      recording
      focusTitle
      crumb={{ parent: '계약', current: '계약 상세', onBack }}
      title={data ? (data.contract.contractNo ?? '문서번호 없음') : '계약 상세'}
      badge={status ? <StatusPill solid label={status.label} tone={status.tone} /> : null}
      sub={
        summary ? (
          <>
              {summary.strong ? <strong>{summary.strong}</strong> : null}
              {summary.rest}
            </>
        ) : (
          '계약 상세를 불러오고 있어요'
        )
      }
    >
      <div className="contract">
        <div className="contract__column">
          <Money data={data} />
          <Disburse data={data} onOpenTransfer={onOpenTransfer} />
          <Installments data={data} onRetry={onRetry} onOpenTransfer={onOpenTransfer} />
        </div>
        <div className="contract__column">
          <Panel title="당사자" className="contract__parties">
            <dl className="contract-facts is-party">
              <Fact label="빌려준 사람">{data ? partyName(data.contract.lender) : null}</Fact>
              <Fact label="빌린 사람">{data ? partyName(data.contract.borrower) : null}</Fact>
            </dl>
            <p className="contract__small">이름은 늘 가려져요</p>
          </Panel>
          <Info data={data} />
        </div>
      </div>
    </Screen>
  );
}

function partyName(party: ContractParty | null): string {
  return party === null ? '아직 없음' : party.nameMasked || NOT_LOADED;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children ?? <Skeleton width={120} height={16} />}</dd>
    </div>
  );
}

function Money({ data }: { data: AdminContractDetailResponse | undefined }) {
  const amount = data ? wonParts(data.contract.amount) : null;
  const side = (value: number | null | undefined) => (value === undefined ? NOT_LOADED : formatWon(value));
  return (
    <section className="contract-money" aria-label="금액">
      <div className="contract-money__main">
        <h2>약속한 돈</h2>
        <p className="contract-money__big">
          {amount ? (
            <>
              {amount.value}
              <span>{amount.unit}</span>
            </>
          ) : data ? (
            EMPTY
          ) : (
            <Skeleton width={160} height={48} />
          )}
        </p>
        <p className="contract-money__note">{data ? splitText(data.repayment) : ''}</p>
      </div>
      <dl className="contract-money__sides">
        <div>
          <dt>갚은 돈</dt>
          <dd>{data ? side(data.repayment?.paid) : <Skeleton width={100} height={24} />}</dd>
        </div>
        <div>
          <dt>남은 돈</dt>
          <dd>{data ? side(data.repayment?.remaining) : <Skeleton width={100} height={24} />}</dd>
        </div>
      </dl>
    </section>
  );
}

function RequestNo({ value, onOpen }: { value: string; onOpen: (requestNo: string) => void }) {
  return (
    <button type="button" className="contract__request" onClick={(event) => !isRepeatClick(event) && onOpen(value)}>
      {value}
    </button>
  );
}

function Disburse({ data, onOpenTransfer }: Pick<Props, 'data' | 'onOpenTransfer'>) {
  const requestNo = data?.repayment?.disburseRequestNo;
  const view = data?.repayment ? disburseView(data.contract.status, data.repayment) : null;
  return (
    <section className="panel contract-disburse" aria-label="대여 송금">
      <h2>대여 송금</h2>
      {view ? (
        <>
          <StatusPill solid={view.tone !== 'gry'} label={view.label} tone={view.tone} />
          <p>{view.time ? formatKst(view.time) : view.note}</p>
        </>
      ) : data ? (
        <p>{NOT_LOADED}</p>
      ) : (
        <Skeleton width={180} height={18} />
      )}
      {requestNo ? (
        <div className="contract-disburse__go">
          <RequestNo value={requestNo} onOpen={onOpenTransfer} />
          <button type="button" className="contract__button" onClick={(event) => !isRepeatClick(event) && onOpenTransfer(requestNo)}>
            거래 보기
          </button>
        </div>
      ) : null}
    </section>
  );
}

const HEADS = ['회차', '상환일', '금액', '갚은 날', '상태', '최근 요청번호'];

function Installments({ data, onRetry, onOpenTransfer }: Omit<Props, 'onBack'>) {
  const repayment = data?.repayment;
  return (
    <Panel title="회차" side="지금 쓰는 회차만 보여요" className="contract__installments">
      {!data ? (
        <div className="contract__skeletons">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={36} />
          ))}
        </div>
      ) : !repayment ? (
        <div className="contract__notice is-red" role="alert">
          <h3>회차와 송금을 불러오지 못했어요</h3>
          <p>송금 서비스가 답하지 않아요. 회차가 없는 것과는 달라요.</p>
          <RetryButton onRetry={onRetry} />
        </div>
      ) : repayment.installments.length === 0 ? (
        <NoInstallments {...noInstallments(data.contract.status, repayment)} onRetry={onRetry} />
      ) : (
        <>
          <table className="installments">
            <thead>
              <tr>
                {HEADS.map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {repayment.installments.map((item) => (
                <InstallmentRow key={item.label} item={item} onOpenTransfer={onOpenTransfer} />
              ))}
            </tbody>
          </table>
          {repayment.installments.some((item) => item.requestNo) ? <p className="contract__guide">요청번호를 누르면 거래 조회로 가요</p> : null}
        </>
      )}
    </Panel>
  );
}

function RetryButton({ onRetry }: Pick<Props, 'onRetry'>) {
  return (
    <button
      type="button"
      className="contract__button contract__retry"
      onClick={(event) => !isRepeatClick(event) && onRetry()}
      onKeyDown={(event) => isHeldEnter(event) && event.preventDefault()}
    >
      다시 불러오기
    </button>
  );
}

function NoInstallments({ title, line, missing, onRetry }: ReturnType<typeof noInstallments> & Pick<Props, 'onRetry'>) {
  return (
    <div className={`contract__notice${missing ? ' is-red' : ''}`}>
      <h3>{title}</h3>
      <p>{line}</p>
      {missing ? <RetryButton onRetry={onRetry} /> : null}
    </div>
  );
}

function InstallmentRow({ item, onOpenTransfer }: { item: AdminInstallment; onOpenTransfer: Props['onOpenTransfer'] }) {
  const status = installmentStatus(item.status);
  return (
    <tr className={`is-${item.status.toLowerCase()}`}>
      <th scope="row">{item.label}회차</th>
      <td>{formatDay(item.dueDate)}</td>
      <td>{formatWon(item.amount)}</td>
      <td>{formatKstDay(item.paidAt)}</td>
      <td>
        <StatusPill solid={status.tone !== 'gry'} label={status.label} tone={status.tone} />
      </td>
      <td>{item.requestNo ? <RequestNo value={item.requestNo} onOpen={onOpenTransfer} /> : EMPTY}</td>
    </tr>
  );
}

function Info({ data }: { data: AdminContractDetailResponse | undefined }) {
  const contract = data?.contract;
  return (
    <Panel title="계약 정보" className="contract__info">
      <dl className="contract-facts">
        <Fact label="체결 방식">{contract ? orEmpty(methodText(contract.connectMethod)) : null}</Fact>
        <Fact label="버전">{contract ? versionText(contract.version) : null}</Fact>
        <Fact label="만든 때">{contract ? formatKst(contract.createdAt) : null}</Fact>
        <Fact label="서명 완료">{contract ? formatKst(contract.concludedAt) : null}</Fact>
        <Fact label="송금 완료">{data ? (data.repayment ? formatKst(data.repayment.disbursedAt) : NOT_LOADED) : null}</Fact>
        <Fact label="끝난 때">{contract ? formatKst(contract.endedAt) : null}</Fact>
        <Fact label="열린 요청">{contract ? openRequestText(contract) : null}</Fact>
      </dl>
      <p className="contract__log">
        조회 기록번호 <strong>{data ? data.logId : ''}</strong>
      </p>
    </Panel>
  );
}
