// 05 계약 조회 · 주인: 진성민
// 피그마 「1219 ADMIN」 05(2277:4381), 05b(2277:4677), 05c(2277:4979), 07(2277:6826), 07b(2277:7023). F-ADM-04, F-ADM-07.
// 회원(04)과 같이 목록과 상세가 같은 주소(/contracts)에서 바뀌고, 운영자가 누를 때만 부른다.
// 상세에서 돌아오면 찾던 조건만 남기고 결과는 지운다. 받은 결과를 조회 기록 없이 다시 보여 주지 않기 위해서다.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { getContract, listContracts } from '../../api/contracts.ts';
import { lookupErrorView } from '../../domain/lookupError.ts';
import { useAuditedLookup } from '../../lib/auditedLookup.ts';
import { handOff, takeHandoff } from '../../lib/requestHandoff.ts';
import type { ApiError } from '../../types/index.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { ContractDetail } from './ContractDetail.tsx';
import { ContractList } from './ContractList.tsx';
import { askMore, findByCondition, findByNumber, retryMore, type Condition } from './contractLookup.ts';
import './contracts.css';

const TARGET = { object: '계약을', service: '계약 서비스' };
const NO_CONDITION: Condition = { status: '', from: '', to: '' };

export function ADM05Contracts() {
  // 같은 메뉴를 다시 누르면 주소는 같고 key 만 바뀐다. 조건과 결과를 버리고 처음부터 그린다
  const { key, state } = useLocation();
  return <Contracts key={key} state={state} />;
}

function Contracts({ state }: { state: unknown }) {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [condition, setCondition] = useState(NO_CONDITION);
  const [inputError, setInputError] = useState<{ at: 'number' | 'condition'; message: string } | null>(null);
  const list = useAuditedLookup(listContracts);
  const detail = useAuditedLookup(getContract);
  const { mutate: openDetail } = detail;

  // 이상 건에서 누른 계약 번호. 꺼내면 지워져 한 번만 부른다
  useEffect(() => {
    const contractId = takeHandoff(state);
    if (contractId) openDetail(Number(contractId));
  }, [state, openDetail]);

  function goBack() {
    detail.reset();
    list.reset();
  }

  const status = detail.isPending
    ? '계약 상세를 불러오고 있어요'
    : detail.isSuccess
      ? '계약 상세를 불러왔어요'
      : list.isPending
        ? '계약을 찾고 있어요'
        : list.isSuccess && detail.isIdle
          ? `모두 ${list.data.totalCount}건 가운데 ${list.data.items.length}건을 보여요`
          : '';

  return (
    <>
      <p className="visually-hidden" role="status">
        {status}
      </p>
      {renderView()}
    </>
  );

  function renderView() {
    if (detail.isError) return <ContractsError error={detail.error} onRetry={() => detail.mutate(detail.variables)} onBack={goBack} />;
    if (!detail.isIdle) {
      return (
        <ContractDetail
          // 다시 부르면 새로 그려 초점이 제목으로 간다. 누른 「다시 불러오기」가 사라져도 초점을 잃지 않는다
          key={detail.submittedAt}
          data={detail.data}
          onBack={goBack}
          onRetry={() => detail.data && detail.mutate(detail.data.contract.contractId)}
          onOpenTransfer={(requestNo) => navigate('/transfers', { state: handOff(requestNo) })}
        />
      );
    }
    // 「더 보기」만 실패하면 이미 받은 줄은 그대로 둔다. 권한이 없어졌으면 모두 가린다
    const moreError = list.isError && list.variables.cursor !== null && list.error.status !== 403 ? lookupErrorView(list.error, TARGET) : null;
    if (list.isError && !moreError) {
      return <ContractsError error={list.error} onRetry={() => list.mutate(list.variables)} onBack={goBack} />;
    }
    return (
      <ContractList
        text={text}
        onText={(value) => {
          setText(value);
          setInputError(null);
        }}
        condition={condition}
        onCondition={(value) => {
          setCondition(value);
          setInputError(null);
        }}
        inputError={inputError}
        page={list.variables}
        loading={list.isPending}
        data={list.data}
        moreError={moreError}
        onFindNumber={() => {
          const message = findByNumber(list, text);
          setInputError(message ? { at: 'number', message } : null);
          // 화면에 보이는 조건이 실제로 찾은 조건과 같게
          setCondition(NO_CONDITION);
        }}
        onFindCondition={(unfinished) => {
          const message = findByCondition(list, condition, unfinished);
          setInputError(message ? { at: 'condition', message } : null);
          setText('');
        }}
        onMore={() => (moreError ? retryMore(list, moreError.action === 'search') : askMore(list, list.data))}
        onOpen={(contractId) => detail.mutate(contractId)}
      />
    );
  }
}

function ContractsError({ error, onRetry, onBack }: { error: ApiError; onRetry: () => void; onBack: () => void }) {
  const view = lookupErrorView(error, TARGET);
  return (
    <Screen title="계약" sub="결과를 보여 주지 못하고 있어요" focusTitle>
      <div className="contracts--error">
        <ErrorPanel
          title={view.title}
          lines={view.lines}
          note={view.note}
          actionLabel={view.action === 'search' ? '다시 찾기' : undefined}
          onAction={view.action === 'retry' ? onRetry : view.action === 'search' ? onBack : undefined}
          traceId={error.traceId}
        />
      </div>
    </Screen>
  );
}
