import graphene

from scanner.schema import Mutation as ScannerMutation
from scanner.schema import Query as ScannerQuery


class Query(ScannerQuery, graphene.ObjectType):
    pass


class Mutation(ScannerMutation, graphene.ObjectType):
    pass


schema = graphene.Schema(query=Query, mutation=Mutation)
