-- Regra única por conta: a mesma nota (chave de 44 dígitos) não pode entrar duas vezes
-- no histórico do mesmo usuário. Notas anônimas seguem a checagem em código.
CREATE UNIQUE INDEX IF NOT EXISTS receipts_user_access_key_uidx
    ON receipts (user_id, access_key)
    WHERE user_id IS NOT NULL AND access_key IS NOT NULL;
