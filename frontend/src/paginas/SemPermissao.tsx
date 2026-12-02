// Página «Sem permissão» (camada de apresentação), RNF02.
// Aparece quando alguém abre o endereço de uma página que o seu perfil não pode usar.
// É só para orientar a pessoa: quem protege os dados é o backend, que responde 403 a estes perfis.
import { Link } from 'react-router'

/**
 * Diz que a página não é para este perfil e leva de volta à página inicial.
 * @param paginaInicial - a página inicial do perfil (ex.: "/chaves").
 */
function SemPermissao({ paginaInicial }: { paginaInicial: string }) {
  return (
    <section className="sem-permissao">
      <h1>Sem permissão</h1>
      <p className="introducao">
        O seu perfil não tem acesso a esta página. Se precisar dela, fale com o administrador.
      </p>
      <Link className="botao-ligacao" to={paginaInicial}>
        Ir para a página inicial
      </Link>
    </section>
  )
}

export default SemPermissao
