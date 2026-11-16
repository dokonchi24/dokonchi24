'use client';

import { GoogleLogin } from '@react-oauth/google';
import { api } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { useNotice } from '@/components/layout/Notice';
import type { Session } from '@/lib/types';
import { useLang } from '@/components/providers/LangProvider';
import { applyPreferredStore, savePlatformSession } from '@/lib/auth';
import { useRouter } from 'next/navigation';

export function GoogleButton() {
  const { login } = useAuth();
  const { show } = useNotice();
  const { lang, t } = useLang();
  const router = useRouter();

  return (
    <div className="w-full flex justify-center">
      <GoogleLogin
        onSuccess={async (credentialResponse) => {
          if (!credentialResponse.credential) return;
          try {
            const auth = await api.auth.googleLogin(credentialResponse.credential);
            if (auth.platformAdmin) {
              savePlatformSession({ token: auth.token, userId: auth.userId, email: auth.email, name: auth.name });
              router.push('/platform');
              return;
            }
            const session: Session = {
              token: auth.token,
              userId: auth.userId,
              accountId: auth.accountId!,
              accountName: auth.accountName!,
              storeId: auth.storeId ?? '',
              storeName: auth.storeName ?? '',
              storeEngine: auth.storeEngine ?? 'GROCERY',
              role: auth.role!,
              email: auth.email,
              name: auth.name,
              plan: auth.plan ?? 'FREE',
              paidUntil: auth.paidUntil,
              storeLocked: auth.storeLocked,
            };
            if (auth.newAccount) {
              const message = {
                uz: `Yangi akkaunt yaratildi: ${auth.email}. Agar oldin boshqa email bilan ro'yxatdan o'tgan bo'lsangiz, ma'lumotlaringiz o'sha akkauntda — chiqib, o'sha email bilan kiring.`,
                ru: `Создан новый аккаунт: ${auth.email}. Если вы раньше регистрировались с другим email, ваши данные находятся в том аккаунте — выйдите и войдите с прежним адресом.`,
                en: `A new account was created for ${auth.email}. If you previously registered with another email, your data remains in that account — sign out and use the original address.`,
              }[lang];
              show(message, 'warning');
            }
            login(await applyPreferredStore(session));
          } catch (err) {
            show((err as Error).message || t('auth.googleError'), 'error');
          }
        }}
        onError={() => show(t('auth.googleError'), 'error')}
        text="signin_with"
        shape="rectangular"
        size="large"
        width={340}
      />
    </div>
  );
}
