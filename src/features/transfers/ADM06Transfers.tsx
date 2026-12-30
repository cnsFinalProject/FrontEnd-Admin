// 06 거래 조회 · 주인: 진성민
// 피그마 「1219 ADMIN」 06(2277:5234), 06b(2277:5445), 06c(2277:5670), 07(2277:6826), 07b(2277:7023). F-ADM-05, F-ADM-07.
// 요청번호 하나로 한 건을 찾는다. 검색과 결과가 같은 주소(/transfers)에서 바뀌고, 요청번호는 주소와 방문 기록에 남기지 않는다.
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { getTransfer } from '../../api/transfers.ts';
import { lookupErrorView } from '../../domain/lookupError.ts';
import { useAuditedLookup } from '../../lib/auditedLookup.ts';
import { takeHandoff } from '../../lib/requestHandoff.ts';
import type { ApiError } from '../../types/index.ts';
import { ErrorPanel } from '../../ui/ErrorPanel.tsx';
import { Screen } from '../layout/Screen.tsx';
import { TransferDetail } from './TransferDetail.tsx';
import { TransferSearch } from './TransferSearch.tsx';
import { findTransfer, isNotFound } from './transferLookup.ts';
import './transfers.css';

const TARGET = { object: '거래를', service: '송금 서비스' };

export function ADM06Transfers() {
  // 같은 메뉴를 다시 누르면 주소는 같고 key 만 바뀐다. 처음 검색칸부터 다시 그린다
  const { key, state } = useLocation();
  return <Transfers key={key} state={state} />;
}

function Transfers({ state }: { state: unknown }) {
  const [text, setText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const lookup = useAuditedLookup(getTransfer);
  const { mutate } = lookup;

  // 계약 상세에서 누른 요청번호. 꺼내면 지워져 한 번만 부른다
  useEffect(() => {
    const requestNo = takeHandoff(state);
    if (requestNo) mutate(requestNo);
  }, [state, mutate]);

  const notFound = isNotFound(lookup.error);
  const status = lookup.isPending ? '거래를 찾고 있어요' : lookup.isSuccess ? '거래를 찾았어요' : notFound ? '맞는 번호가 없어요' : '';
  const search = {
    text,
    inputError,
    onText: (value: string) => {
      setText(value);
      setInputError(null);
    },
    onFind: () => setInputError(findTransfer(lookup, text)),
  };

  function goBack() {
    lookup.reset();
    setText('');
    setInputError(null);
  }

  return (
    <>
      <p className="visually-hidden" role="status">
        {status}
      </p>
      {lookup.isError && !notFound ? (
        <TransfersError error={lookup.error} onRetry={() => lookup.mutate(lookup.variables)} onBack={goBack} />
      ) : lookup.isSuccess ? (
        <TransferDetail
          key={lookup.data.requestNo}
          transfer={lookup.data}
          loadedAt={lookup.submittedAt}
          onFind={(requestNo) => {
            setText(requestNo);
            findTransfer(lookup, requestNo);
          }}
          onBack={goBack}
        />
      ) : (
        <TransferSearch {...search} loading={lookup.isPending} notFound={notFound} />
      )}
    </>
  );
}

function TransfersError({ error, onRetry, onBack }: { error: ApiError; onRetry: () => void; onBack: () => void }) {
  const view = lookupErrorView(error, TARGET);
  return (
    <Screen title="거래" sub="결과를 보여 주지 못하고 있어요" focusTitle>
      <div className="transfers transfers--error">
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
