import { EnvironmentConfig } from "./environments/EnvironmentConfig";

export class TestConfig {
  private readonly env = new EnvironmentConfig();

  readonly TenantUrl = this.env.tenantUrl;
  readonly AdminBaseUrl = this.env.adminBaseUrl;
  readonly AdminLoginPath = this.env.adminLoginPath;
  readonly AdminHomePath = this.env.adminHomePath;
  readonly AdminUrl = `${this.env.adminBaseUrl}${this.env.adminLoginPath}`;
  readonly AnonymousUserUrl = this.env.anonymousUserUrl;
  readonly ExternalUserUrl = this.env.externalUserUrl;
  get TenantUsername(): string {
    return this.env.tenantUsername;
  }
  get TenantPassword(): string {
    return this.env.tenantPassword;
  }
  get AdminUsername(): string {
    return this.env.adminUsername;
  }
  get AdminPassword(): string {
    return this.env.adminPassword;
  }
  get ExternalUsername(): string {
    return this.env.externalUsername;
  }
  get ExternalPassword(): string {
    return this.env.externalPassword;
  }
  get SupervisorUsername(): string {
    return this.env.supervisorUsername;
  }
  get SupervisorPassword(): string {
    return this.env.supervisorPassword;
  }
}
