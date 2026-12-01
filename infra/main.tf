terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.21"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "aws" {
  region = var.aws_region

  # Company/Projectタグを全リソースに自動付与する。
  # IAM側の許可ポリシーはこのタグ（Company=linory）を条件に権限を絞っているため、
  # 他のlinoryアプリのTerraformでも同じdefault_tagsを設定することで
  # プロジェクト名に関わらず同一のIAMポリシーを使い回せる。
  default_tags {
    tags = {
      Company   = "linory"
      Project   = var.project_name
      ManagedBy = "terraform"
    }
  }
}

data "aws_caller_identity" "current" {}
