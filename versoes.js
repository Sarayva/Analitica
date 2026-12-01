// HISTÓRICO DE VERSÕES (a mais nova primeiro; cada versão tem a tag vX.Y.Z no Git)
const VERSOES = [
    {
        numero: '2.0.0', data: '01/12/2026', titulo: 'Nova regra de preço e resultado ao lado',
        mudancas: [
            'Alvo sempre logo abaixo do 1º em aparições, com final ,49 ou ,99 (se o 1º custar até R$ 0,49, fica R$ 0,01 abaixo).',
            'Nossos 3 preços mais recorrentes, com a ação sugerida: Baixar, Manter ou Subir.',
            '"Subir" só aparece quando estamos 4% ou mais abaixo do 1º.',
            'Alvo editável, com a diferença em % atualizada enquanto você digita.',
            'Resultado ao lado do campo de dados, sem rolar a tela no computador.',
            'Enter gera a análise, e o texto fica selecionado para a próxima colagem.',
            'Cada rede ocupa só uma posição no TOP 3.',
            'Drogaria São Paulo (DPSP) passa a contar como concorrente.',
            'Histórico e PDF incluem os nossos preços e o alvo editado.',
            'Correções: EAN e nome do PDF presos à consulta anterior, títulos apagados no PDF do modo escuro e texto colado tratado com segurança.',
            'Botão de versão com as alterações de cada uma.'
        ]
    },
    {
        numero: '1.3.0', data: '01/09/2026', titulo: 'TOP 3 só de concorrentes',
        mudancas: ['Nossa rede deixa de aparecer no TOP 3 concorrentes.', 'TOP 3 ordenado por quantidade de aparições.']
    },
    {
        numero: '1.2.0', data: '07/08/2026', titulo: 'Preço psicológico',
        mudancas: ['Regra do preço psicológico atualizada para finais ,49 e ,99.']
    },
    {
        numero: '1.1.0', data: '07/08/2026', titulo: 'Novo visual',
        mudancas: ['Nova logo e ícone na aba do navegador.', 'Cabeçalho centralizado e letras mais harmoniosas.', 'Modo escuro com paleta neutra no padrão Windows 11.']
    },
    {
        numero: '1.0.0', data: '07/08/2026', titulo: 'Primeira versão',
        mudancas: ['Primeira versão publicada da Analítica.']
    }
];

function abrirVersoes() {
    document.getElementById('versionList').innerHTML = VERSOES.map((v, i) => `
        <details class="version-item"${i === 0 ? ' open' : ''}>
            <summary><strong>v${v.numero}</strong><span>${v.titulo}</span><small>${i === 0 ? 'atual · ' : ''}${v.data}</small></summary>
            <ul>${v.mudancas.map(m => `<li>${m}</li>`).join('')}</ul>
        </details>`).join('');
    const janela = document.getElementById('versionDialog');
    janela.showModal();
    janela.scrollTop = 0;
}

document.getElementById('btnVersao').textContent = 'v' + VERSOES[0].numero;
// Clicar fora da janela fecha
document.getElementById('versionDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
