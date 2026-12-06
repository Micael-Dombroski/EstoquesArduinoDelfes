"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTema } from "@/app/providers";
import { Icone } from "@/components/icones";
import { BotaoInstalarApp, LogoEstoque } from "@/components/instalar-app";
import { api } from "@/lib/api";
import { ROTULO_PERFIL, salvarSessao, type Sessao } from "@/lib/auth";
import { mensagemDeErro } from "@/lib/errors";
import type { PerfilUsuario } from "@/lib/types";

const CHAVE_OCULTAR_LOGIN_RAPIDO = "estoque:ocultar_login_rapido";
const CHAVE_CONTAS_RAPIDAS = "estoque:contas_login_rapido";

type ContaLoginRapido = {
  perfil: PerfilUsuario;
  nome: string;
  email: string;
  senha: string;
};

function destinoPadrao(perfil: PerfilUsuario): string {
  if (perfil === "SOLICITANTE") return "/saida";
  if (perfil === "COMPRAS") return "/pedidos";
  return "/";
}

function carregarContasSalvas(): ContaLoginRapido[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = window.localStorage.getItem(CHAVE_CONTAS_RAPIDAS);
    if (!salvo) return [];
    const parsed = JSON.parse(salvo);
    return Array.isArray(parsed) ? (parsed as ContaLoginRapido[]) : [];
  } catch {
    return [];
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { tema, alternarTema } = useTema();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const [loginRapidoOculto, setLoginRapidoOculto] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(CHAVE_OCULTAR_LOGIN_RAPIDO) === "true";
  });

  const [contasRapidas, setContasRapidas] = useState<ContaLoginRapido[]>(carregarContasSalvas);

  // Estado do prompt "Salvar no login rápido?" após autenticar com uma conta ainda não salva
  const [pendenteSalvar, setPendenteSalvar] = useState<{
    sessao: Sessao;
    senhaDigitada: string;
    destino: string;
  } | null>(null);

  // O servidor não enxerga o localStorage: sem esperar a hidratação, o painel de acessos rápidos
  // aparecia só no cliente e o React acusava diferença entre o HTML do servidor e o do navegador.
  const hidratado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const exibirPainelRapido = hidratado && !loginRapidoOculto && contasRapidas.length > 0;

  function persistirContas(novas: ContaLoginRapido[]) {
    setContasRapidas(novas);
    window.localStorage.setItem(CHAVE_CONTAS_RAPIDAS, JSON.stringify(novas));
  }

  function removerPainelLoginRapido() {
    setLoginRapidoOculto(true);
    persistirContas([]);
    window.localStorage.setItem(CHAVE_OCULTAR_LOGIN_RAPIDO, "true");
  }

  function removerContaRapida(emailAlvo: string) {
    const novas = contasRapidas.filter(
      (c) => c.email.toLowerCase() !== emailAlvo.toLowerCase(),
    );
    persistirContas(novas);
  }

  function finalizarNavegacao(sessao: Sessao, destino: string) {
    toast.success(`Bem-vindo(a), ${sessao.usuario.nome}!`);
    router.push(destino);
  }

  function confirmarSalvarLoginRapido() {
    if (!pendenteSalvar) return;
    const { sessao, senhaDigitada, destino } = pendenteSalvar;
    const emailNorm = sessao.usuario.email.toLowerCase();

    const novaConta: ContaLoginRapido = {
      perfil: sessao.usuario.perfil,
      nome: sessao.usuario.nome,
      email: sessao.usuario.email,
      senha: senhaDigitada,
    };

    const semDuplicata = contasRapidas.filter((c) => c.email.toLowerCase() !== emailNorm);
    persistirContas([...semDuplicata, novaConta]);
    setLoginRapidoOculto(false);
    window.localStorage.removeItem(CHAVE_OCULTAR_LOGIN_RAPIDO);

    toast.success(`Login rápido salvo para ${sessao.usuario.nome}!`);
    setPendenteSalvar(null);
    router.push(destino);
  }

  function recusarSalvarLoginRapido() {
    if (!pendenteSalvar) return;
    const { sessao, destino } = pendenteSalvar;
    setPendenteSalvar(null);
    finalizarNavegacao(sessao, destino);
  }

  async function autenticar(
    credenciais: { email: string; senha: string },
    opcoes?: { destino?: string; origemRapida?: boolean },
  ) {
    setCarregando(true);
    try {
      const sessao = await api<Sessao>("/auth/login", {
        method: "POST",
        body: JSON.stringify(credenciais),
      });
      salvarSessao(sessao);

      const destino = opcoes?.destino ?? destinoPadrao(sessao.usuario.perfil);
      const emailNorm = sessao.usuario.email.toLowerCase();
      const jaSalvo =
        !loginRapidoOculto &&
        contasRapidas.some(
          (c) => c.email.toLowerCase() === emailNorm && c.senha === credenciais.senha,
        );

      // Se entrou digitando credenciais e este login ainda não está salvo no login rápido, pergunta se deseja salvar
      if (!opcoes?.origemRapida && !jaSalvo) {
        setPendenteSalvar({
          sessao,
          senhaDigitada: credenciais.senha,
          destino,
        });
        return;
      }

      finalizarNavegacao(sessao, destino);
    } catch (e) {
      toast.error(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }

  function aoSubmeter(e: React.FormEvent) {
    e.preventDefault();
    autenticar({ email, senha }, { origemRapida: false });
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        className={`mb-4 flex w-full flex-wrap items-center justify-between gap-3 ${
          exibirPainelRapido ? "max-w-4xl" : "max-w-md"
        }`}
      >
        <div className="flex items-center gap-3">
          <LogoEstoque className="size-11" />
          <div>
            <h1 className="text-2xl font-bold leading-tight">Estoque Delfes</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {exibirPainelRapido
                ? "Entre com sua conta ou escolha um acesso salvo"
                : "Entre com seu e-mail e senha para acessar o sistema"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <BotaoInstalarApp variante="compacto" />
          <button
            type="button"
            onClick={alternarTema}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Tema: {tema === "escuro" ? "Escuro" : "Claro"}
          </button>
        </div>
      </div>

      <div
        className={`grid w-full gap-6 ${
          exibirPainelRapido ? "max-w-4xl md:grid-cols-2 md:items-start" : "max-w-md grid-cols-1"
        }`}
      >
        {/* Formulário de login */}
        <form
          onSubmit={aoSubmeter}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Acesso com credenciais</h2>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@estoque.local"
                className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus-visible:outline-blue-400"
              />
            </div>

            <div>
              <label htmlFor="senha" className="mb-1.5 block text-sm font-medium">
                Senha
              </label>
              <div className="relative">
                <input
                  id="senha"
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••"
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white pr-12 pl-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus-visible:outline-blue-400"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={mostrarSenha}
                  className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:outline-blue-400"
                >
                  <Icone nome={mostrarSenha ? "olhoFechado" : "olho"} className="size-5" />
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={carregando}
            className="mt-6 h-12 w-full rounded-lg bg-blue-700 font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {carregando ? "Entrando..." : "Entrar"}
          </button>
        </form>

        {/* Acesso rápido */}
        {exibirPainelRapido && (
          <section
            aria-label="Acessos rápidos salvos"
            className="order-first rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900 md:order-none"
          >
            <h2 className="mb-1 text-lg font-semibold">Entrar com 1 clique</h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Toque em uma conta para entrar direto. Use o ✕ para tirá-la da lista.
            </p>

            <div className="space-y-2.5">
              {contasRapidas.map((c) => {
                const info = ROTULO_PERFIL[c.perfil];
                return (
                  <div
                    key={c.email}
                    className="group relative flex items-start rounded-lg border border-slate-200 transition-colors hover:border-blue-500 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-blue-500 dark:hover:bg-slate-800/70"
                  >
                    <button
                      type="button"
                      disabled={carregando}
                      onClick={() => {
                        setEmail(c.email);
                        setSenha(c.senha);
                        autenticar(
                          { email: c.email, senha: c.senha },
                          { destino: destinoPadrao(c.perfil), origemRapida: true },
                        );
                      }}
                      className="flex min-w-0 flex-1 flex-col items-start gap-1 p-3 pr-12 text-left disabled:opacity-60"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{c.nome}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${info.cor}`}>
                          {info.nome}
                        </span>
                      </div>
                      <p className="max-w-full truncate text-[13px] text-slate-500 dark:text-slate-400">{c.email}</p>
                      <p className="hidden text-[13px] text-slate-600 sm:block dark:text-slate-400">{info.descricao}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => removerContaRapida(c.email)}
                      aria-label={`Remover login rápido de ${c.nome}`}
                      title={`Remover ${c.nome} do login rápido`}
                      className="absolute top-1.5 right-1.5 flex size-9 items-center justify-center rounded-md text-sm text-slate-400 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={removerPainelLoginRapido}
              className="mt-4 h-10 rounded-md px-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
            >
              Remover todos os logins rápidos
            </button>
          </section>
        )}
      </div>

      {/* Modal de confirmação para salvar a conta no Login Rápido caso ainda não esteja salva */}
      {pendenteSalvar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-salvar-login"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 id="titulo-salvar-login" className="text-lg font-semibold">
                Salvar no login rápido?
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  ROTULO_PERFIL[pendenteSalvar.sessao.usuario.perfil].cor
                }`}
              >
                {ROTULO_PERFIL[pendenteSalvar.sessao.usuario.perfil].nome}
              </span>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400">
              A conta de <strong>{pendenteSalvar.sessao.usuario.nome}</strong> (
              <span className="font-mono text-xs">{pendenteSalvar.sessao.usuario.email}</span>) ainda
              não está salva no acesso rápido. Deseja salvá-la para entrar com 1 clique nas próximas
              vezes?
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={recusarSalvarLoginRapido}
                className="h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Agora não
              </button>
              <button
                type="button"
                autoFocus
                onClick={confirmarSalvarLoginRapido}
                className="h-11 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Salvar login rápido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
