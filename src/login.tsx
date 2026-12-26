import { useState } from 'preact/hooks'
import { cloudLogin, cloudReset } from './cloud'
import { setSetting } from './db'
import { Meadow } from './meadow'
import { Form } from './ui'

/** Connexion au compte du troupeau : une seule fois par appareil. */
export function Login({ onDone }: { onDone: () => void }) {
  const [create, setCreate] = useState(false)
  const [info, setInfo] = useState('')
  const [email, setEmail] = useState('')
  return (
    <div class="login">
      <Meadow />
      <div class="login-in">
        <h1>GeneTrack</h1>
        <Form
          key={create ? 'c' : 'l'}
          fields={[
            { name: 'email', label: 'E-mail', type: 'email', placeholder: 'vous@mail.fr', required: true },
            { name: 'pw', label: 'Mot de passe', type: 'password', placeholder: create ? '6 caractères min.' : '', required: true },
            ...(create ? [{ name: 'pw2', label: 'Confirmer', type: 'password' as const, required: true }] : []),
          ]}
          initial={{ email, pw: '', pw2: '' }}
          submitLabel={create ? 'Créer le compte' : 'Se connecter'}
          onChange={(v) => setEmail(String(v.email).trim())}
          onSubmit={async (v) => {
            const pw = String(v.pw)
            if (create && pw !== v.pw2) throw new Error('Les deux mots de passe diffèrent.')
            await cloudLogin(email, pw, create)
            await setSetting('syncEmail', email)
            onDone()
          }}
        >
          {info && <p class="note glass">{info}</p>}
        </Form>
        <div class="liens">
          <button type="button" onClick={() => { setCreate(!create); setInfo('') }}>{create ? 'J’ai déjà un compte' : 'Créer un compte'}</button>
          {!create && (
            <button type="button" onClick={async () => {
              if (!email) return setInfo('Saisissez d’abord votre e-mail.')
              try {
                await cloudReset(email)
                setInfo(`E-mail envoyé à ${email}.`)
              } catch (e) {
                setInfo(e instanceof Error ? e.message : String(e))
              }
            }}>Mot de passe oublié</button>
          )}
        </div>
      </div>
    </div>
  )
}
