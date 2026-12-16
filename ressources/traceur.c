/*
** Le traceur de fuites de l'extension.
**
** tdf dit combien d'octets une fonction a perdus, mais pas quel malloc les a réservés.
** Ce fichier rejoue son test en notant d'où vient chaque malloc de l'étudiant, puis écrit
** ceux que personne n'a libérés. Le code de tdf est inclus tel quel, jamais modifié.
**
** Compilation : cc -g -fsanitize=address,undefined -DT_<nom> -DTDF_TESTS='"…/tests.c"'
**               -I <projet> traceur.c <build>/libtest.a
** Sortie, dans le fichier $TDF_TRACE, une ligne par endroit :
**   octets <tab> nombre <tab> cas de test <tab> fichier:ligne:fonction <tab> …
*/
#include <execinfo.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void	*tracer_malloc(size_t taille);
static void	tracer_free(void *bloc);

/* tests.c remplace free à son tour dans ses propres tests : ses appels arrivent quand même ici. */
#define malloc(n) tracer_malloc(n)
#define free(p) tracer_free(p)
#include TDF_TESTS
#undef malloc
#undef free

#define TRACES 65536
#define APPELS 24
#define ENDROITS 64
#define LIEUX 4096

typedef struct s_trace
{
	void	*bloc;
	size_t	taille;
	int		profondeur;
	void	*appels[APPELS];
	char	cas[200];
}	t_trace;

typedef struct s_lieu
{
	void	*retour;
	char	texte[200];
}	t_lieu;

typedef struct s_endroit
{
	char	chemin[1024];
	char	cas[200];
	size_t	octets;
	int		nombre;
}	t_endroit;

void	__sanitizer_symbolize_pc(void *pc, const char *format, char *sortie, size_t taille);

static t_trace	g_traces[TRACES];
static int		g_dernier;

static void	*tracer_malloc(size_t taille)
{
	t_trace	*trace;
	void	*bloc;

	bloc = malloc(taille);
	if (!bloc || g_dernier == TRACES)
		return (bloc);
	trace = &g_traces[g_dernier++];
	trace->bloc = bloc;
	trace->taille = taille;
	trace->profondeur = backtrace(trace->appels, APPELS);
	snprintf(trace->cas, sizeof(trace->cas), "%s", g_case);
	return (bloc);
}

/* Les blocs sont presque toujours libérés peu après leur malloc : on cherche depuis la fin. */
static void	tracer_free(void *bloc)
{
	int	i;

	i = g_dernier;
	while (bloc && --i >= 0)
	{
		if (g_traces[i].bloc == bloc)
		{
			g_traces[i].bloc = NULL;
			break ;
		}
	}
	while (g_dernier > 0 && !g_traces[g_dernier - 1].bloc)
		g_dernier--;
	free(bloc);
}

/* « ft_itoa.c:38:ft_itoa », ou rien si l'appel vient de tdf ou du système. */
static const char	*situer_appel(void *retour)
{
	static t_lieu	lieux[LIEUX];
	static int		connus;
	char			ligne[1024];
	char			*fichier;
	char			*fonction;
	int				i;

	i = 0;
	while (i < connus && lieux[i].retour != retour)
		i++;
	if (i < connus || connus == LIEUX)
		return (i < connus ? lieux[i].texte : "");
	/* On donne l'adresse du retour : la fonction recule elle-même jusqu'à l'instruction d'appel. */
	__sanitizer_symbolize_pc(retour, "%s:%l:%f", ligne, sizeof(ligne));
	/* Selon le système, le chemin est complet ou réduit au nom du fichier. */
	fichier = strrchr(ligne, '/');
	fichier = fichier ? fichier + 1 : ligne;
	/* Sous Linux, la libc donne aussi ses lignes : « libc-start.c:360:__libc_start_main_impl ». */
	fonction = strrchr(fichier, ':');
	lieux[i].retour = retour;
	if (strstr(fichier, ".c:") && strncmp(fichier, "tests.c:", 8) != 0 && strncmp(fichier, "traceur.c:", 10) != 0
		&& !(fonction && strncmp(fonction, ":__", 3) == 0))
		snprintf(lieux[i].texte, sizeof(lieux[i].texte), "%s", fichier);
	connus++;
	return (lieux[i].texte);
}

/* Les appels de l'étudiant, du malloc vers le test. Vide : le bloc appartient à tdf. */
static void	situer(const t_trace *trace, char *chemin, size_t taille)
{
	const char	*lieu;
	size_t		ecrit;
	int			i;

	ecrit = 0;
	chemin[0] = '\0';
	i = -1;
	while (++i < trace->profondeur && ecrit < taille)
	{
		lieu = situer_appel(trace->appels[i]);
		if (lieu[0])
			ecrit += (size_t)snprintf(chemin + ecrit, taille - ecrit, "\t%s", lieu);
	}
}

static void	ranger(t_endroit *endroits, int *nombre, const t_trace *trace)
{
	char	chemin[1024];
	int		i;

	situer(trace, chemin, sizeof(chemin));
	if (!chemin[0])
		return ;
	i = 0;
	while (i < *nombre && strcmp(endroits[i].chemin, chemin) != 0)
		i++;
	if (i == ENDROITS)
		return ;
	if (i == *nombre)
	{
		(*nombre)++;
		memcpy(endroits[i].chemin, chemin, sizeof(chemin));
		memcpy(endroits[i].cas, trace->cas, sizeof(trace->cas));
	}
	endroits[i].octets += trace->taille;
	endroits[i].nombre++;
}

__attribute__((destructor))
static void	raconter(void)
{
	static t_endroit	endroits[ENDROITS];
	const char			*chemin;
	FILE				*sortie;
	int					nombre;
	int					i;

	chemin = getenv("TDF_TRACE");
	sortie = chemin ? fopen(chemin, "w") : NULL;
	if (!sortie)
		return ;
	nombre = 0;
	i = -1;
	while (++i < g_dernier)
		if (g_traces[i].bloc)
			ranger(endroits, &nombre, &g_traces[i]);
	i = -1;
	while (++i < nombre)
		fprintf(sortie, "%zu\t%d\t%s%s\n", endroits[i].octets, endroits[i].nombre, endroits[i].cas, endroits[i].chemin);
	fclose(sortie);
}
