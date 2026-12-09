import { useState } from 'react';

import { useToast } from '@/components/Toast';
import { useRepositories } from '@/data/DataProvider';

/** '보고 싶어'를 전하고 결과를 토스트로 알린다. 보냈으면 true. [보내기, 보내는 중인지] */
export function useSendMiss(): [() => Promise<boolean>, boolean] {
  const repos = useRepositories();
  const toast = useToast();
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (sending) return false;
    setSending(true);
    try {
      const couple = await repos.couple.getCouple();
      if (couple.members.length < 2) {
        toast('상대와 연결하면 전할 수 있어요');
        return false;
      }
      await repos.notices.sendMiss();
      toast('보고 싶다고 전했어요.', 'heart');
      return true;
    } catch {
      toast('전하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      return false;
    } finally {
      setSending(false);
    }
  };
  return [send, sending];
}
