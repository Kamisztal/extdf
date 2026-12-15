import type { Module } from './projet.ts';
import { nettoyer, trouverFonctions, type Appel } from './langageC.ts';

/** Fonctions externes que chaque sujet autorise. */
export const AUTORISEES: Record<Module, readonly string[]> = {
  libft: ['malloc', 'free', 'write'],
  printf: ['malloc', 'free', 'write'],
  gnl: ['read', 'malloc', 'free'],
  push_swap: ['read', 'write', 'malloc', 'free', 'exit'],
};

/**
 * Fonctions de la libc qu'on voit passer dans du code d'étudiant. Une liste, plutôt que
 * « tout ce qui n'est pas défini » : une fonction d'aide pas encore écrite n'est pas une triche.
 */
const LIBC = new Set(
  `malloc free calloc realloc reallocf reallocarray alloca exit _exit abort atexit system getenv setenv
  atoi atol atoll atof strtol strtoll strtoul strtoull strtod abs labs llabs div qsort bsearch rand srand random srandom arc4random
  read write open close lseek pread pwrite dup dup2 pipe fork execve execvp wait waitpid kill signal sigaction sleep usleep access unlink
  stat fstat lstat mmap munmap isatty getcwd chdir
  printf fprintf sprintf snprintf dprintf vprintf vfprintf vsprintf vsnprintf vdprintf asprintf vasprintf
  puts fputs putchar fputc putc gets fgets getchar fgetc getc getline getdelim scanf fscanf sscanf
  fopen fdopen fclose fread fwrite fflush fseek ftell rewind feof ferror perror strerror
  memset memcpy memmove memchr memcmp memccpy mempcpy memrchr memmem bzero bcopy bcmp explicit_bzero
  strlen strnlen strcpy strncpy stpcpy stpncpy strlcpy strcat strncat strlcat strcmp strncmp strcasecmp strncasecmp strcoll
  strchr strrchr strchrnul index rindex strstr strcasestr strnstr strpbrk strspn strcspn strtok strtok_r strsep strdup strndup
  isalpha isdigit isalnum isascii isprint isspace isupper islower ispunct isxdigit iscntrl isgraph isblank toupper tolower toascii
  time clock gettimeofday localtime gmtime ctime strftime
  pow sqrt cbrt fabs floor ceil round log log2 log10 exp fmod sin cos tan setjmp longjmp`.split(/\s+/),
);

/** Appels à des fonctions que le sujet interdit, là où ils sont écrits. */
export function appelsInterdits(module: Module, source: string): Appel[] {
  const { appels, declarees } = trouverFonctions(nettoyer(source));
  return appels.filter(({ nom }) => LIBC.has(nom) && !declarees.has(nom) && !AUTORISEES[module].includes(nom));
}
