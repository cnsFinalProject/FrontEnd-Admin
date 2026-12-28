// 05 계약 목록 · 주인: 진성민
// 피그마에는 결과가 있는 화면만 있다. 처음, 찾는 중, 0건, 더 보기, 금액 칸은 명세(F-ADM-04, API-ADM-04)에 맞춰 더했다.
import { useRef, type FormEvent } from 'react';
import type { ContractPage } from '../../api/contracts.ts';
import { contractStatus, listTitle, STATUS_OPTIONS, versionText } from '../../domain/contract.ts';
import type { LookupErrorView } from '../../domain/lookupError.ts';
import { EMPTY, formatKst } from '../../lib/format.ts';
import { formatWon } from '../../lib/money.ts';
import { isHeldEnter, isRepeatClick } from '../../lib/repeatPress.ts';
import type { AdminContractListResponse, AdminContractSummary, ContractStatus } from '../../types/lookups.ts';
import { Skeleton } from '../../ui/Panel.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { StatusPill } from '../../ui/StatusPill.tsx';
import { Screen } from '../layout/Screen.tsx';
import type { Condition } from './contractLookup.ts';

type Props = {
  text: string;
  onText: (value: string) => void;
  condition: Condition;
  onCondition: (value: Condition) => void;
  /** 보내기 전에 막은 이유 */
  inputError: { at: 'number' | 'condition'; message: string } | null;
  /** 마지막으로 찾은 조건. 아직 찾지 않았으면 undefined */
  page: ContractPage | undefined;
  loading: boolean;
  data: AdminContractListResponse | undefined;
  /** 「더 보기」만 실패했을 때 */
  moreError: LookupErrorView | null;
  onFindNumber: () => void;
  /** 날짜를 덜 적은 채 누르면 true */
  onFindCondition: (unfinished: boolean) => void;
  onMore: () => void;
  onOpen: (contractId: number) => void;
};

const HEADS = ['문서번호', '상태', '버전', '금액', '만든 때', '서명 완료', '끝난 때'];

export function ContractList(props: Props) {
  const { page, loading, data, moreError } = props;
  const rows = data?.items ?? page?.shown ?? [];
  const none = data?.totalCount === 0;
  const title = page ? listTitle(page.filter) : '계약';

  return (
    <Screen
      recording
      title={
        data ? (
          <>
            {title} <em>{data.totalCount.toLocaleString('ko-KR')}건</em>
          </>
        ) : (
          title
        )
      }
      sub={loading ? '계약을 찾고 있어요' : '문서번호로 찾거나 상태와 기간으로 좁혀요'}
    >
      <div className="contracts__bar">
        <div className="contracts__number">
          <SearchBox
            label="문서번호로 계약 찾기"
            placeholder="문서번호를 끝까지 입력해 주세요"
            value={props.text}
            onChange={props.onText}
            onSubmit={props.onFindNumber}
            error={props.inputError?.at === 'number' ? props.inputError.message : null}
            autoFocus
          />
        </div>
        <ConditionForm {...props} />
      </div>

      <section className="contracts__list" aria-label="계약 목록">
        {rows.length > 0 || (loading && page) ? (
          <table className="contract-table">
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
              {rows.map((item) => (
                <ContractRow key={item.contractId} item={item} onOpen={props.onOpen} />
              ))}
              {loading
                ? [0, 1, 2].map((i) => (
                    <tr key={i}>
                      {HEADS.map((name) => (
                        <td key={name}>
                          <Skeleton width="70%" height={16} />
                        </td>
                      ))}
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        ) : none ? (
          <div className="contracts__empty">
            <h2>{page?.filter.contractNo ? '맞는 번호가 없어요' : '조건에 맞는 계약이 없어요'}</h2>
            <p>{page?.filter.contractNo ? '번호를 다시 확인해 주세요. 번호 일부로는 찾지 않아요.' : '상태나 만든 날을 바꿔서 다시 찾아 주세요.'}</p>
            <p>못 찾은 검색도 조회 기록에 남아요</p>
          </div>
        ) : (
          <div className="contracts__empty">
            <h2>어떤 계약을 찾을까요?</h2>
            <p>문서번호를 넣고 「찾기」를 누르거나, 상태와 만든 날을 고르고 「보기」를 눌러요.</p>
            <p>계약을 찾으면 조회 기록이 남아요</p>
          </div>
        )}
        {rows.length > 0 ? (
          <div className="contracts__foot">
            <p>문서번호를 누르면 계약 상세로 가요</p>
            {moreError ? (
              <p className="contracts__more-error" role="alert">
                {moreError.title}. {moreError.action === 'search' ? '처음부터 다시 찾아 주세요.' : moreError.lines.join(' ')}
              </p>
            ) : null}
            {data?.nextCursor || moreError ? (
              <button type="button" className="contracts__more" onClick={(event) => !isRepeatClick(event) && props.onMore()} onKeyDown={stopHeldEnter}>
                {!moreError ? '더 보기' : moreError.action === 'search' ? '처음부터 다시 찾기' : '다시 불러오기'}
              </button>
            ) : null}
            {data ? (
              <p>
                모두 {data.totalCount.toLocaleString('ko-KR')}건{data.nextCursor ? ` 가운데 ${rows.length}건` : ''}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>
    </Screen>
  );
}

function stopHeldEnter(event: { key: string; repeat: boolean; preventDefault: () => void }) {
  if (isHeldEnter(event)) event.preventDefault();
}

/** 고르는 것만으로는 부르지 않는다. 목록에서 화살표로 지나간 상태마다 조회 기록이 남지 않게 「보기」를 눌러야 찾는다 */
function ConditionForm({ condition, onCondition, inputError, onFindCondition }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const error = inputError?.at === 'condition' ? inputError.message : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    // 날짜를 덜 적으면 값은 빈 글로 온다. 기간 없이 찾은 것으로 넘어가지 않게 확인한다
    const inputs = [...(formRef.current?.querySelectorAll<HTMLInputElement>('input[type=date]') ?? [])];
    onFindCondition(inputs.some((input) => input.validity.badInput));
  }

  const day = (name: 'from' | 'to', label: string) => (
    <input type="date" max="9999-12-31" aria-label={label} value={condition[name]} onChange={(event) => onCondition({ ...condition, [name]: event.target.value })} />
  );

  return (
    <form className="condition" ref={formRef} onSubmit={submit} onKeyDown={stopHeldEnter} noValidate>
      <label className="condition__label">
        상태
        <select
          className={`condition__status${condition.status ? ' is-on' : ''}`}
          value={condition.status}
          onChange={(event) => onCondition({ ...condition, status: event.target.value as ContractStatus | '' })}
        >
          <option value="">전체</option>
          {STATUS_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <span className="condition__label" role="group" aria-label="만든 날">
        만든 날
        <span className={`condition__days${error ? ' is-error' : ''}`}>
          {day('from', '만든 날 시작')}부터 {day('to', '만든 날 끝')}까지
        </span>
      </span>
      <button type="submit" className="condition__button" onClick={(event) => isRepeatClick(event) && event.preventDefault()}>
        보기
      </button>
      {error ? (
        <p className="condition__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function ContractRow({ item, onOpen }: { item: AdminContractSummary; onOpen: (contractId: number) => void }) {
  const status = contractStatus(item.status);
  return (
    <tr>
      <th scope="row">
        <button
          type="button"
          className="contract-table__open"
          aria-label={item.contractNo ? undefined : '문서번호가 아직 없는 계약 상세'}
          // 「찾기」나 「보기」의 두 번째 누름이 그 자리에 온 줄을 열지 않게 넘긴다
          onClick={(event) => !isRepeatClick(event) && onOpen(item.contractId)}
        >
          {item.contractNo ?? EMPTY}
        </button>
      </th>
      <td>
        <StatusPill label={status.label} tone={status.tone} />
      </td>
      <td>{versionText(item.version)}</td>
      <td>{formatWon(item.amount)}</td>
      <td>{formatKst(item.createdAt)}</td>
      <td>{formatKst(item.concludedAt)}</td>
      <td>{formatKst(item.endedAt)}</td>
    </tr>
  );
}
