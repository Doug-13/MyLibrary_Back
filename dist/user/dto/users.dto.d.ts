export declare enum LibraryVisibility {
    PUBLIC = "public",
    FRIENDS = "friends",
    PRIVATE = "private"
}
export declare enum ThemePref {
    LIGHT = "light",
    DARK = "dark",
    SYSTEM = "system"
}
export declare enum LanguagePref {
    PT_BR = "pt-BR",
    EN_US = "en-US"
}
export declare class NotificationsDTO {
    push?: boolean;
    email?: boolean;
    loanRequests?: boolean;
    returns?: boolean;
    friends?: boolean;
}
export declare class CreateUserDTO {
    readonly nome_completo: string;
    readonly username?: string;
    readonly idFirebase: string;
    readonly email?: string;
    readonly telefone?: string;
    readonly sobremim?: string;
    readonly foto_perfil?: string;
    readonly endereco?: string;
    readonly data_nascimento?: string;
    readonly visibilidade_biblioteca?: LibraryVisibility;
    readonly generos_favoritos?: string[];
    readonly cod_usuario?: string;
    readonly data_cadastro?: string;
    readonly expoPushToken?: string;
    readonly theme?: ThemePref;
    readonly language?: LanguagePref;
    readonly notifications?: NotificationsDTO;
}
export declare class UpdateUserPrefsDTO {
    theme?: ThemePref;
    language?: LanguagePref;
    visibilidade_biblioteca?: LibraryVisibility;
    notifications?: NotificationsDTO;
}
declare const UpdateUserDTO_base: import("@nestjs/mapped-types").MappedType<Partial<CreateUserDTO>>;
export declare class UpdateUserDTO extends UpdateUserDTO_base {
}
export {};
