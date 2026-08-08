variable "aws_region" {
  description = "AWSリージョン"
  type        = string
  default     = "ap-northeast-1"
}

variable "project_name" {
  description = "リソース名のプレフィックス"
  type        = string
  default     = "notification-app"
}

variable "basic_auth_username" {
  description = "Web UIのBasic認証ユーザー名"
  type        = string
  sensitive   = true
}

variable "basic_auth_password" {
  description = "Web UIのBasic認証パスワード"
  type        = string
  sensitive   = true
}
